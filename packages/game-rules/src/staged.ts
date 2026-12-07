// 分段回合引擎：把「出題 → 指定的人輸入 → 公布 → 下一段 → 總結」抽成共用流程。
// 第一波的派對、破冰、教會遊戲都建在這上面；前端只要一個通用畫面（PartyGame）就能全部呈現。
// 規則：伺服器決定誰要輸入、何時公布；view 只送出這個人可以看的東西。
import { moderateDeep } from './moderation.ts';
import type { ActResult, Ctx, GameDef, GameId, PlayerRef, Text } from './types.ts';

export type Label = Text | string;

/* ---------- 給前端的輸入與公布區塊 ---------- */

export type Input =
  | { kind: 'choice'; options: Label[]; mine: number | null; skip?: boolean }
  | { kind: 'number'; mine: number | null; unit?: Label; min?: number; max?: number }
  | { kind: 'text'; mine: string | null; max: number; placeholder?: Label }
  | { kind: 'player'; candidates: string[]; mine: string | null }
  | { kind: 'entry'; entries: { id: number; text: string }[]; mine: number | null }
  | { kind: 'rank'; options: Label[]; pick: number; mine: number[] | null }
  | { kind: 'dual'; a: Label; b: Label; options: Label[]; mine: [number, number] | null }
  | { kind: 'statements'; mine: { texts: string[]; lie: number } | null; max: number }
  | { kind: 'match'; targets: string[]; words: Label[]; mine: Record<string, number> | null };

export type Block =
  | { t: 'answer'; label: Label; value: Label }
  | { t: 'note'; text: Label }
  /** 只用語音念、畫面上不顯示（聽指令練習）。 */
  | { t: 'speak'; text: Label }
  | { t: 'bars'; rows: { label: Label; count: number; pids?: string[]; good?: boolean; mine?: boolean }[] }
  | { t: 'rows'; rows: { pids?: string[]; label?: Label; text: Label; value?: Label; good?: boolean; mine?: boolean }[] }
  | { t: 'story'; lines: { pid: string; text: string }[] }
  | { t: 'chips'; label: Label; items: Label[] }
  | { t: 'board'; cells: { text: Label; color: string | null; open: boolean }[] }
  | { t: 'scores'; rows: { pid: string; score: number; rank: number; bot: boolean }[]; mine: { score: number; rank: number; of: number } | null };

export interface StagedView {
  kind: 'staged';
  phase: 'input' | 'reveal' | 'summary';
  progress: { i: number; n: number } | null;
  focus: string | null;
  title: Label | null;
  prompt: Label | null;
  context: Block[];
  input: Input | null;
  wait: Label | null;
  answered: number;
  expected: number;
  reveal: Block[] | null;
  summary: Block[] | null;
  last: boolean;
}

/* ---------- 狀態 ---------- */

export interface Step {
  kind: string;
  reveal: boolean;
  [k: string]: any;
}

export interface StagedState<D = any> {
  players: PlayerRef[];
  steps: Step[];
  step: number;
  phase: 'input' | 'reveal' | 'summary';
  inputs: Record<string, any>[];
  scores: Record<string, number>;
  data: D;
}

export type StagedAction = { type: 'submit'; value: unknown } | { type: 'close' } | { type: 'next' };

export interface InputView {
  title?: Label | null;
  prompt?: Label | null;
  focus?: string | null;
  context?: Block[];
  input: Input | null;
  wait?: Label | null;
}

export interface StagedSpec<D> {
  id: GameId;
  name: Text;
  desc: Text;
  minPlayers: number;
  maxPlayers: number;
  /** false：需要真人說話、寫字或分享的遊戲，AI 玩家只觀戰。 */
  bots: boolean;
  /** false：不計入排名（例如純分享、價值排序）。 */
  ranked?: boolean;
  setup(players: PlayerRef[], ctx: Ctx, options: Record<string, unknown>): { steps: Step[]; data: D };
  /** 這一段要等誰輸入。預設：所有玩家。 */
  expected?(s: StagedState<D>, step: Step): string[];
  /** 檢查並整理輸入；回傳 undefined 代表不合法。 */
  accept(s: StagedState<D>, step: Step, pid: string, value: unknown): unknown;
  /** 這一段結束時（全員作答或主持人收卷）計分或準備下一段。 */
  onClose?(s: StagedState<D>, step: Step, ctx: Ctx): StagedState<D>;
  /** 這一段已經沒有意義（例如主角離開）就整段跳過。 */
  skip?(s: StagedState<D>, step: Step): boolean;
  viewInput(s: StagedState<D>, step: Step, pid: string | null): InputView;
  viewReveal(s: StagedState<D>, step: Step, pid: string | null): Block[];
  viewSummary(s: StagedState<D>, pid: string | null): Block[];
  /** 本段在進度列算第幾題；回傳 null 不顯示。 */
  progress?(s: StagedState<D>, step: Step): { i: number; n: number } | null;
  bot?(s: StagedState<D>, step: Step, botId: string, ctx: Ctx): unknown;
}

/* ---------- 共用小工具 ---------- */

export const cleanText = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮]/g, ' ').replace(/\s+/g, ' ').trim();
  const chars = [...s];
  if (chars.length === 0 || chars.length > max) return undefined;
  return s;
};

export const isIndex = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;

export function addScore(scores: Record<string, number>, pid: string, n: number): Record<string, number> {
  return { ...scores, [pid]: (scores[pid] ?? 0) + n };
}

/** 本場排名：同分同名次；AI 玩家另外標示，不和真人紀錄混算。 */
export function ranking(players: PlayerRef[], scores: Record<string, number>): { pid: string; score: number; rank: number; bot: boolean }[] {
  const all = players.map((p) => ({ pid: p.id, score: scores[p.id] ?? 0, bot: p.isBot })).sort((a, b) => b.score - a.score);
  return all.map((x) => ({ ...x, rank: all.findIndex((y) => y.score === x.score) + 1 }));
}

export function scoreBlock(s: StagedState, pid: string | null): Block {
  const rows = ranking(s.players, s.scores);
  const me = pid ? rows.find((r) => r.pid === pid) : undefined;
  return { t: 'scores', rows, mine: me ? { score: me.score, rank: me.rank, of: rows.length } : null };
}

export const ids = (s: StagedState) => s.players.map((p) => p.id);
export const has = (s: StagedState, pid: string | null): pid is string => pid !== null && s.players.some((p) => p.id === pid);

/* ---------- 引擎 ---------- */

export function staged<D>(spec: StagedSpec<D>): GameDef<StagedState<D>, StagedAction> {
  const expected = (s: StagedState<D>, st: Step) => (spec.expected ? spec.expected(s, st) : ids(s)).filter((id) => has(s, id));

  const advance = (s: StagedState<D>): StagedState<D> =>
    s.step + 1 >= s.steps.length ? { ...s, phase: 'summary' } : { ...s, step: s.step + 1, phase: 'input' };

  const close = (s: StagedState<D>, ctx: Ctx): StagedState<D> => {
    const st = s.steps[s.step];
    const next = spec.onClose ? spec.onClose(s, st, ctx) : s;
    return st.reveal ? { ...next, phase: 'reveal' } : advance(next);
  };

  const settle = (s: StagedState<D>, ctx: Ctx): StagedState<D> => {
    for (let guard = 0; guard < 1000 && s.phase === 'input'; guard++) {
      const st = s.steps[s.step];
      if (spec.skip?.(s, st)) {
        s = advance(s);
        continue;
      }
      const got = s.inputs[s.step];
      if (!expected(s, st).every((id) => got[id] !== undefined)) return s;
      s = close(s, ctx);
    }
    return s;
  };

  return {
    id: spec.id,
    name: spec.name,
    desc: spec.desc,
    minPlayers: spec.minPlayers,
    maxPlayers: spec.maxPlayers,
    humansOnly: !spec.bots,

    init(players, ctx, options) {
      const ps = spec.bots ? players : players.filter((p) => !p.isBot);
      const { steps, data } = spec.setup(ps, ctx, options ?? {});
      const s: StagedState<D> = { players: ps, steps, step: 0, phase: 'input', inputs: steps.map(() => ({})), scores: {}, data };
      return steps.length ? settle(s, ctx) : { ...s, phase: 'summary' };
    },

    act(s, pid, action, ctx, isHost) {
      switch (action?.type) {
        case 'submit': {
          if (s.phase !== 'input') return { ok: false, error: 'not_answering' };
          const st = s.steps[s.step];
          if (!expected(s, st).includes(pid)) return { ok: false, error: 'not_your_turn' };
          if (!moderateDeep(action.value).ok) return { ok: false, error: 'blocked_content' };
          const v = spec.accept(s, st, pid, action.value);
          if (v === undefined) return { ok: false, error: 'bad_choice' };
          const inputs = s.inputs.slice();
          inputs[s.step] = { ...inputs[s.step], [pid]: v };
          return { ok: true, state: settle({ ...s, inputs }, ctx) };
        }
        case 'close':
          if (!isHost) return { ok: false, error: 'host_only' };
          if (s.phase !== 'input') return { ok: false, error: 'not_answering' };
          return { ok: true, state: settle(close(s, ctx), ctx) };
        case 'next':
          if (!isHost) return { ok: false, error: 'host_only' };
          if (s.phase !== 'reveal') return { ok: false, error: 'not_revealed' };
          return { ok: true, state: settle(advance(s), ctx) };
        default:
          return { ok: false, error: 'bad_action' } as ActResult<StagedState<D>>;
      }
    },

    view(s, viewer): StagedView {
      const pid = has(s, viewer) ? viewer : null;
      const st = s.steps[s.step];
      const base: StagedView = {
        kind: 'staged',
        phase: s.phase,
        progress: null,
        focus: null,
        title: null,
        prompt: null,
        context: [],
        input: null,
        wait: null,
        answered: 0,
        expected: 0,
        reveal: null,
        summary: null,
        last: s.step + 1 >= s.steps.length,
      };
      if (s.phase === 'summary') return { ...base, summary: spec.viewSummary(s, pid) };
      const exp = expected(s, st);
      const iv = spec.viewInput(s, st, pid);
      const v: StagedView = {
        ...base,
        progress: spec.progress ? spec.progress(s, st) : null,
        focus: iv.focus ?? null,
        title: iv.title ?? null,
        prompt: iv.prompt ?? null,
        context: iv.context ?? [],
        answered: exp.filter((id) => s.inputs[s.step][id] !== undefined).length,
        expected: exp.length,
      };
      if (s.phase === 'reveal') return { ...v, reveal: spec.viewReveal(s, st, pid) };
      const mayInput = pid !== null && exp.includes(pid);
      return { ...v, input: mayInput ? iv.input : null, wait: mayInput ? null : iv.wait ?? null };
    },

    isOver: (s) => s.phase === 'summary',
    scores: (s) => (spec.ranked === false ? null : s.scores),

    botAction(s, botId, ctx) {
      if (!spec.bot || s.phase !== 'input' || !s.players.some((p) => p.id === botId && p.isBot)) return null;
      const st = s.steps[s.step];
      if (s.inputs[s.step][botId] !== undefined || !expected(s, st).includes(botId)) return null;
      const value = spec.bot(s, st, botId, ctx);
      return value === undefined ? null : { type: 'submit', value };
    },

    onPlayerLeft(s, pid) {
      if (!has(s, pid)) return s;
      const next = { ...s, players: s.players.filter((p) => p.id !== pid) };
      // 沒有 ctx 可用時用固定亂數；onClose 只在需要洗牌時用到它
      return next.phase === 'input' ? settle(next, { rng: Math.random, now: Date.now(), lang: 'zh' }) : next;
    },
  };
}
