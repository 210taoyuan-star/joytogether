// 第一波遊戲：全部建在分段回合引擎（staged.ts）上，約會骰子是獨立的主持工具。
import type { GameDef, PlayerRef, Text } from './types.ts';
import { randInt, shuffle } from './rng.ts';
import { COMMON_GROUND_QUESTIONS } from './content.ts';
import {
  CAPTION_SCENES,
  COUPLE_QUESTIONS,
  DATE_DICE,
  ESTIMATE_QUESTIONS,
  MAJORITY_QUESTIONS,
  STORY_OPENINGS,
  STORY_WORDS,
  TRIVIA,
  VALUE_DECKS,
  WHO_MOST_PROMPTS,
  type TriviaPack,
} from './partyContent.ts';
import { addScore, cleanText, has, ids, isIndex, scoreBlock, staged, type Block, type Label, type StagedState, type Step } from './staged.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });
const WAIT = tt('等其他人作答…', 'Waiting for others…');

function rounds(options: Record<string, unknown>, def: number, min: number, max: number): number {
  const v = options.rounds;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.floor(v), min), max) : Math.min(def, max);
}

/** 依題號組成「一題一段、每段都公布」的步驟。 */
const qSteps = (n: number, extra: (i: number) => Record<string, unknown> = () => ({})): Step[] =>
  Array.from({ length: n }, (_, i) => ({ kind: 'q', reveal: true, i, ...extra(i) }));

const progressI = (s: StagedState, st: Step) => ({ i: (st.i as number) + 1, n: s.steps.filter((x) => x.kind === st.kind).length });

function choiceBars(s: StagedState, step: number, options: Label[], pid: string | null, good: (i: number) => boolean, exclude: string[] = []): Block {
  const got = s.inputs[step];
  return {
    t: 'bars',
    rows: options.map((label, i) => {
      const pids = Object.keys(got).filter((id) => got[id] === i && !exclude.includes(id));
      return { label, count: pids.length, pids, good: good(i), mine: pid !== null && got[pid] === i };
    }),
  };
}

const join = (xs: Text[], sep = '／'): Text => ({ zh: xs.map((x) => x.zh).join(sep), en: xs.map((x) => x.en).join(' / ') });

/* ================= 多數派預言 ================= */

export const majority = staged<{ qs: typeof MAJORITY_QUESTIONS }>({
  id: 'majority',
  name: tt('多數派預言', 'Majority Rules'),
  desc: tt('二選一，選你覺得「多數人會選」的那一邊。站在多數派就得分。', 'Pick the side you think most people will pick. Land in the majority to score.'),
  minPlayers: 2,
  maxPlayers: 200,
  bots: true,
  setup(_p, ctx, o) {
    const qs = shuffle(MAJORITY_QUESTIONS, ctx.rng).slice(0, rounds(o, 5, 3, 15));
    return { steps: qSteps(qs.length), data: { qs } };
  },
  accept: (_s, _st, _p, v) => (isIndex(v, 2) ? v : undefined),
  onClose(s, st) {
    const got = s.inputs[s.step];
    const c = [0, 1].map((i) => Object.values(got).filter((x) => x === i).length);
    const max = Math.max(...c);
    let scores = s.scores;
    if (max > 0) for (const [pid, a] of Object.entries(got)) if (c[a as number] === max) scores = addScore(scores, pid, 1);
    return { ...s, scores, data: s.data, steps: s.steps.map((x) => (x === st ? { ...x, counts: c } : x)) };
  },
  viewInput: (s, st, pid) => ({ prompt: s.data.qs[st.i].q, wait: WAIT, input: { kind: 'choice', options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null } }),
  viewReveal(s, st, pid) {
    const c: number[] = st.counts ?? [0, 0];
    const max = Math.max(...c);
    return [
      choiceBars(s, s.step, s.data.qs[st.i].options, pid, (i) => max > 0 && c[i] === max),
      { t: 'note', text: c[0] === c[1] ? tt('平手！兩邊都算多數派，每人 +1。', 'A tie! Both sides count as the majority: +1 each.') : tt('站在多數派的人 +1 分。', 'Everyone in the majority gets +1.') },
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid), { t: 'note', text: tt('第一名就是你們的「民調專家」！', 'Whoever reads the room best is your pollster!') }],
  progress: progressI,
  bot: (_s, _st, _b, ctx) => randInt(ctx.rng, 0, 1),
});

/* ================= 誰最可能 ================= */

export const whoMost = staged<{ prompts: Text[] }>({
  id: 'whoMost',
  ranked: false,
  name: tt('誰最可能', 'Who’s Most Likely'),
  desc: tt('匿名投票「最可能做這件事的人」。只公布票數，永遠不公布誰投給誰。', 'Vote anonymously for who fits each prompt. Only totals are shown, never who voted for whom.'),
  minPlayers: 3,
  maxPlayers: 200,
  bots: false,
  setup(_p, ctx, o) {
    const prompts = shuffle(WHO_MOST_PROMPTS, ctx.rng).slice(0, rounds(o, 5, 3, 15));
    return { steps: qSteps(prompts.length), data: { prompts } };
  },
  accept: (s, _st, pid, v) => (typeof v === 'string' && v !== pid && has(s, v) ? v : undefined),
  viewInput: (s, st, pid) => ({
    prompt: s.data.prompts[st.i],
    wait: WAIT,
    input: { kind: 'player', candidates: ids(s).filter((id) => id !== pid), mine: pid ? s.inputs[s.step][pid] ?? null : null },
  }),
  viewReveal(s) {
    const tally = new Map<string, number>();
    for (const v of Object.values(s.inputs[s.step])) tally.set(v as string, (tally.get(v as string) ?? 0) + 1);
    const rows = [...tally].sort((a, b) => b[1] - a[1]);
    const top = rows[0]?.[1] ?? 0;
    return [
      { t: 'rows', rows: rows.map(([id, n]) => ({ pids: [id], text: '', value: tt(`${n} 票`, `${n} vote${n > 1 ? 's' : ''}`), good: n === top })) },
      { t: 'note', text: tt('最高票的人，請說一句感言！', 'Top pick: say a few words!') },
    ];
  },
  viewSummary(s) {
    const rows = s.steps.map((st, k) => {
      const tally = new Map<string, number>();
      for (const v of Object.values(s.inputs[k])) tally.set(v as string, (tally.get(v as string) ?? 0) + 1);
      const top = Math.max(0, ...tally.values());
      return { label: s.data.prompts[st.i], pids: [...tally].filter(([, n]) => n === top && n > 0).map(([id]) => id), text: '' };
    });
    return [{ t: 'rows', rows }];
  },
  progress: progressI,
});

/* ================= 二真一假 ================= */

type Statements = { texts: string[]; lie: number };

export const twoTruths = staged<{ order: string[] }>({
  id: 'twoTruths',
  name: tt('二真一假', 'Two Truths and a Lie'),
  desc: tt('每人寫三句關於自己的事，其中一句是假的。大家來猜，騙過越多人分數越高。', 'Write three things about yourself, one of them false. Fool as many people as you can.'),
  minPlayers: 3,
  maxPlayers: 30,
  bots: false,
  setup(players, ctx) {
    const order = shuffle(players.map((p) => p.id), ctx.rng);
    return { steps: [{ kind: 'write', reveal: false }, ...order.map((subject, i) => ({ kind: 'guess', reveal: true, subject, i }))], data: { order } };
  },
  expected: (s, st) => (st.kind === 'guess' ? ids(s).filter((id) => id !== st.subject) : ids(s)),
  skip: (s, st) => st.kind === 'guess' && (!has(s, st.subject) || s.inputs[0][st.subject] === undefined),
  accept(_s, st, _pid, v) {
    if (st.kind === 'guess') return isIndex(v, 3) ? v : undefined;
    const o = v as Partial<Statements> | null;
    if (!o || !Array.isArray(o.texts) || o.texts.length !== 3 || !isIndex(o.lie, 3)) return undefined;
    const texts = o.texts.map((x) => cleanText(x, 60));
    return texts.every((x) => x) ? { texts, lie: o.lie } : undefined;
  },
  onClose(s, st) {
    if (st.kind !== 'guess') return s;
    const mine: Statements = s.inputs[0][st.subject];
    let scores = s.scores;
    for (const [pid, g] of Object.entries(s.inputs[s.step])) scores = g === mine.lie ? addScore(scores, pid, 1) : addScore(scores, st.subject, 1);
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    if (st.kind === 'write') {
      return {
        title: tt('先寫下你的三句話', 'First, write your three statements'),
        prompt: tt('兩句真話、一句假話，然後標出哪一句是假的', 'Two truths and one lie. Then mark which one is the lie'),
        wait: WAIT,
        input: { kind: 'statements', mine: pid ? s.inputs[0][pid] ?? null : null, max: 60 },
      };
    }
    const mine: Statements = s.inputs[0][st.subject];
    return {
      focus: st.subject,
      prompt: tt('{p} 的三句話，哪一句是假的？', 'Which of {p}’s statements is the lie?'),
      context: pid === st.subject ? [{ t: 'chips', label: tt('你寫的三句', 'Your statements'), items: mine.texts }] : [],
      wait: tt('大家正在猜你的假話，先別說喔！', 'Everyone is guessing your lie. Keep a straight face!'),
      input: { kind: 'choice', options: mine.texts, mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st, pid) {
    const mine: Statements = s.inputs[0][st.subject];
    const fooled = Object.values(s.inputs[s.step]).filter((g) => g !== mine.lie).length;
    return [
      { t: 'answer', label: tt('假話是', 'The lie was'), value: mine.texts[mine.lie] },
      choiceBars(s, s.step, mine.texts, pid, (i) => i === mine.lie),
      { t: 'note', text: tt(`{p} 騙過了 ${fooled} 個人。`, `{p} fooled ${fooled}.`) },
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid), { t: 'note', text: tt('猜中假話得 1 分；每騙過一個人，作者得 1 分。', 'Spot a lie: +1. Each person you fool: +1.') }],
  progress: (s, st) => (st.kind === 'guess' ? { i: (st.i as number) + 1, n: s.data.order.length } : null),
});

/* ================= 估估看 ================= */

export function estimatePoints(guess: number, answer: number): number {
  if (!(guess > 0) || !(answer > 0)) return 0;
  return Math.max(0, Math.round(10 - 5 * Math.abs(Math.log2(guess / answer))));
}
const fmtNum = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export const estimate = staged<{ qs: typeof ESTIMATE_QUESTIONS }>({
  id: 'estimate',
  name: tt('估估看', 'Ballpark'),
  desc: tt('數字估算題，越接近答案分數越高；差兩倍以內都還有分。', 'Estimate the number. The closer you are, the more you score; within 2× still earns points.'),
  minPlayers: 1,
  maxPlayers: 200,
  bots: true,
  setup(_p, ctx, o) {
    const qs = shuffle(ESTIMATE_QUESTIONS, ctx.rng).slice(0, rounds(o, 5, 3, 15));
    return { steps: qSteps(qs.length), data: { qs } };
  },
  accept: (_s, _st, _p, v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 1e12 ? v : undefined),
  onClose(s, st) {
    const a = s.data.qs[st.i].answer;
    let scores = s.scores;
    for (const [pid, g] of Object.entries(s.inputs[s.step])) scores = addScore(scores, pid, estimatePoints(g as number, a));
    return { ...s, scores };
  },
  viewInput: (s, st, pid) => ({ prompt: s.data.qs[st.i].q, wait: WAIT, input: { kind: 'number', unit: s.data.qs[st.i].unit, mine: pid ? s.inputs[s.step][pid] ?? null : null } }),
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    const rows = Object.entries(s.inputs[s.step])
      .map(([id, g]) => ({ id, g: g as number, p: estimatePoints(g as number, q.answer) }))
      .sort((x, y) => y.p - x.p || Math.abs(x.g - q.answer) - Math.abs(y.g - q.answer))
      .map((r) => ({ pids: [r.id], text: fmtNum(r.g), value: `+${r.p}`, good: r.p >= 8, mine: r.id === pid }));
    return [
      { t: 'answer', label: tt('答案', 'Answer'), value: tt(`${fmtNum(q.answer)} ${q.unit.zh}`.trim(), `${fmtNum(q.answer)} ${q.unit.en}`.trim()) },
      { t: 'rows', rows },
      { t: 'note', text: q.fact },
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid)],
  progress: progressI,
  bot(s, st, _b, ctx) {
    const a = s.data.qs[st.i].answer;
    return Math.max(1, Math.round(a * 2 ** (ctx.rng() * 3.2 - 1.6)));
  },
});

/* ================= 神標題 ================= */

type Entry = { pid: string; text: string };

export const caption = staged<{ scenes: Text[]; entries: Record<number, Entry[]> }>({
  id: 'caption',
  name: tt('神標題', 'Caption This'),
  desc: tt('一個好笑的情境，每人寫一句標題，再匿名票選最好笑的一句。', 'Everyone writes a caption for a funny scene, then votes anonymously for the best.'),
  minPlayers: 3,
  maxPlayers: 200,
  bots: false,
  setup(_p, ctx, o) {
    const scenes = shuffle(CAPTION_SCENES, ctx.rng).slice(0, rounds(o, 3, 1, 6));
    const steps = scenes.flatMap((_, i) => [
      { kind: 'write', reveal: false, i },
      { kind: 'vote', reveal: true, i },
    ]);
    return { steps, data: { scenes, entries: {} } };
  },
  skip: (s, st) => st.kind === 'vote' && (s.data.entries[st.i]?.length ?? 0) < 2,
  accept(s, st, pid, v) {
    if (st.kind === 'write') return cleanText(v, 40);
    const es = s.data.entries[st.i] ?? [];
    return isIndex(v, es.length) && es[v].pid !== pid ? v : undefined;
  },
  onClose(s, st, ctx) {
    if (st.kind === 'write') {
      const list = shuffle(
        Object.entries(s.inputs[s.step]).map(([pid, text]) => ({ pid, text: text as string })),
        ctx.rng,
      );
      return { ...s, data: { ...s.data, entries: { ...s.data.entries, [st.i]: list } } };
    }
    let scores = s.scores;
    const es = s.data.entries[st.i];
    for (const v of Object.values(s.inputs[s.step])) scores = addScore(scores, es[v as number].pid, 1);
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const scene = s.data.scenes[st.i];
    if (st.kind === 'write') {
      return { title: tt('寫一句標題', 'Write a caption'), prompt: scene, wait: WAIT, input: { kind: 'text', max: 40, placeholder: tt('最多 40 字', 'Up to 40 characters'), mine: pid ? s.inputs[s.step][pid] ?? null : null } };
    }
    const es = s.data.entries[st.i] ?? [];
    return {
      title: tt('投給最喜歡的一句（不能投自己）', 'Vote for your favorite (not your own)'),
      prompt: scene,
      wait: WAIT,
      input: { kind: 'entry', entries: es.map((e, id) => ({ id, text: e.text })).filter((e) => es[e.id].pid !== pid), mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st, pid) {
    const es = s.data.entries[st.i];
    const votes = es.map((_, i) => Object.values(s.inputs[s.step]).filter((v) => v === i).length);
    const top = Math.max(...votes);
    const rows = es
      .map((e, i) => ({ pids: [e.pid], text: e.text, value: tt(`${votes[i]} 票`, `${votes[i]} vote${votes[i] === 1 ? '' : 's'}`), good: top > 0 && votes[i] === top, mine: e.pid === pid, n: votes[i] }))
      .sort((a, b) => b.n - a.n)
      .map(({ n: _n, ...r }) => r);
    return [{ t: 'rows', rows }];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid), { t: 'note', text: tt('每得到一票加 1 分。', 'Each vote you receive is +1.') }],
  progress: (s, st) => ({ i: (st.i as number) + 1, n: s.data.scenes.length }),
});

/* ================= 故事接龍 ================= */

interface StoryData {
  opening: Text;
  assigned: Record<string, number>; // pid → STORY_WORDS index
  pool: number[];
  turns: number;
}

function storyLines(s: StagedState<StoryData>, upto: number): { pid: string; text: string }[] {
  const out: { pid: string; text: string }[] = [];
  for (let k = 0; k < upto; k++) {
    const st = s.steps[k];
    if (st.kind === 'turn' && s.inputs[k][st.pid] !== undefined) out.push({ pid: st.pid, text: s.inputs[k][st.pid] });
  }
  return out;
}

export const story = staged<StoryData>({
  id: 'story',
  name: tt('故事接龍', 'Story Chain'),
  desc: tt('每人輪流接一句故事，還要偷偷把自己的秘密詞放進去。最後互猜每個人的秘密詞。', 'Take turns adding a line, sneaking in your secret word. At the end, guess everyone’s word.'),
  minPlayers: 3,
  maxPlayers: 8,
  bots: false,
  setup(players, ctx, o) {
    const laps = rounds(o, 2, 1, 3);
    const words = shuffle(STORY_WORDS.map((_, i) => i), ctx.rng);
    const order = shuffle(players.map((p) => p.id), ctx.rng);
    const assigned = Object.fromEntries(order.map((pid, i) => [pid, words[i]]));
    const pool = shuffle(words.slice(0, order.length + 2), ctx.rng);
    const steps: Step[] = [];
    for (let l = 0; l < laps; l++) order.forEach((pid) => steps.push({ kind: 'turn', reveal: false, pid, i: steps.length }));
    steps.push({ kind: 'guess', reveal: true });
    return { steps, data: { opening: STORY_OPENINGS[randInt(ctx.rng, 0, STORY_OPENINGS.length - 1)], assigned, pool, turns: steps.length - 1 } };
  },
  expected: (s, st) => (st.kind === 'turn' ? [st.pid] : ids(s)),
  skip: (s, st) => st.kind === 'turn' && !has(s, st.pid),
  accept(s, st, pid, v) {
    if (st.kind === 'turn') return cleanText(v, 60);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
    const out: Record<string, number> = {};
    for (const [target, w] of Object.entries(v as Record<string, unknown>)) {
      if (target === pid || !has(s, target) || !isIndex(w, s.data.pool.length)) return undefined;
      out[target] = w;
    }
    return out;
  },
  onClose(s, st) {
    if (st.kind !== 'guess') return s;
    let scores = s.scores;
    for (const [g, map] of Object.entries(s.inputs[s.step]) as [string, Record<string, number>][]) {
      for (const target of ids(s)) {
        if (target === g) continue;
        if (s.data.pool[map[target]] === s.data.assigned[target]) scores = addScore(scores, g, 1);
        else scores = addScore(scores, target, 1);
      }
    }
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const ctx: Block[] = [{ t: 'note', text: s.data.opening }, { t: 'story', lines: storyLines(s, s.step) }];
    if (pid) ctx.push({ t: 'chips', label: tt('你的秘密詞（只有你看得到）', 'Your secret word (only you see it)'), items: [STORY_WORDS[s.data.assigned[pid]]] });
    if (st.kind === 'turn') {
      return {
        focus: st.pid,
        title: tt('輪到 {p} 接故事', '{p}’s turn'),
        prompt: tt('接一句故事，自然地放進你的秘密詞', 'Add one line and slip in your secret word'),
        context: ctx,
        wait: tt('{p} 正在寫…', '{p} is writing…'),
        input: { kind: 'text', max: 60, placeholder: tt('最多 60 字', 'Up to 60 characters'), mine: null },
      };
    }
    return {
      title: tt('故事完成！', 'The story is done!'),
      prompt: tt('猜猜每個人的秘密詞', 'Guess everyone’s secret word'),
      context: ctx,
      wait: WAIT,
      input: { kind: 'match', targets: ids(s).filter((id) => id !== pid), words: s.data.pool.map((w) => STORY_WORDS[w]), mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, _st, pid) {
    const guesses = Object.entries(s.inputs[s.step]) as [string, Record<string, number>][];
    return [
      { t: 'story', lines: storyLines(s, s.step) },
      {
        t: 'rows',
        rows: ids(s).map((target) => {
          const others = guesses.filter(([g]) => g !== target);
          const right = others.filter(([, m]) => s.data.pool[m[target]] === s.data.assigned[target]).length;
          return { pids: [target], text: STORY_WORDS[s.data.assigned[target]], value: tt(`${right}/${others.length} 人猜中`, `${right}/${others.length} guessed`), mine: target === pid };
        }),
      },
    ];
  },
  viewSummary: (s, pid) => [{ t: 'note', text: s.data.opening }, { t: 'story', lines: storyLines(s, s.data.turns) }, scoreBlock(s, pid)],
  progress: (s, st) => (st.kind === 'turn' ? { i: (st.i as number) + 1, n: s.data.turns } : null),
});

/* ================= 家人懂我嗎 ================= */

export const knowMe = staged<{ qs: typeof COMMON_GROUND_QUESTIONS }>({
  id: 'knowMe',
  name: tt('家人懂我嗎', 'Do You Know Me?'),
  desc: tt('每題有一位主角先選自己的答案，其他人猜他會選什麼。適合家人、小家、老朋友。', 'Each round one person answers about themselves while everyone else guesses. Great for families and old friends.'),
  minPlayers: 2,
  maxPlayers: 30,
  bots: false,
  setup(players, ctx, o) {
    const subjects = shuffle(players.map((p) => p.id), ctx.rng);
    const n = rounds(o, subjects.length, 2, 10);
    const qs = shuffle(COMMON_GROUND_QUESTIONS, ctx.rng).slice(0, n);
    return { steps: qSteps(qs.length, (i) => ({ subject: subjects[i % subjects.length] })), data: { qs } };
  },
  skip: (s, st) => !has(s, st.subject),
  accept: (s, st, _p, v) => (isIndex(v, s.data.qs[st.i].options.length) ? v : undefined),
  onClose(s, st) {
    const got = s.inputs[s.step];
    const a = got[st.subject];
    if (a === undefined) return s;
    let scores = s.scores;
    for (const [pid, g] of Object.entries(got)) if (pid !== st.subject && g === a) scores = addScore(scores, pid, 1);
    return { ...s, scores };
  },
  viewInput: (s, st, pid) => ({
    focus: st.subject,
    title: pid === st.subject ? tt('這題的主角是你：選你自己的答案', 'This one is about you: pick your own answer') : tt('猜猜 {p} 會選什麼', 'Guess what {p} will pick'),
    prompt: s.data.qs[st.i].q,
    wait: WAIT,
    input: { kind: 'choice', options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null },
  }),
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    const a = s.inputs[s.step][st.subject];
    return [
      a === undefined ? { t: 'note', text: tt('{p} 這題沒有作答。', '{p} did not answer this one.') } : { t: 'answer', label: tt('{p} 的答案', '{p}’s answer'), value: q.options[a] },
      choiceBars(s, s.step, q.options, pid, (i) => i === a, [st.subject]),
    ];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid), { t: 'note', text: tt('最懂大家的人是誰？結束後聊聊哪一題最意外。', 'Who knows everyone best? Talk about the biggest surprise.') }],
  progress: progressI,
});

/* ================= 價值卡排序（含教會 C22 幸福排序） ================= */

export const values = staged<{ deck: Text[]; pick: number }>({
  id: 'values',
  ranked: false,
  name: tt('價值卡排序', 'Value Cards'),
  desc: tt('從 12 張價值卡挑出你心中最重要的幾張並排序，再看大家的共識和分歧。個人選擇只有自己看得到。', 'Choose and rank your most important values, then see where the group agrees and differs. Your picks stay private.'),
  minPlayers: 1,
  maxPlayers: 200,
  bots: false,
  setup(_p, _ctx, o) {
    const deck = VALUE_DECKS[o.deck === 'church' ? 'church' : 'general'];
    const pick = o.pick === 5 ? 5 : 3;
    return { steps: [{ kind: 'rank', reveal: false }], data: { deck, pick } };
  },
  accept(s, _st, _p, v) {
    if (!Array.isArray(v) || v.length !== s.data.pick) return undefined;
    if (!v.every((x) => isIndex(x, s.data.deck.length)) || new Set(v).size !== v.length) return undefined;
    return v.slice();
  },
  viewInput: (s, _st, pid) => ({
    prompt: tt(`依序點選你最重要的 ${s.data.pick} 張卡`, `Tap your top ${s.data.pick} in order`),
    wait: WAIT,
    input: { kind: 'rank', options: s.data.deck, pick: s.data.pick, mine: pid ? s.inputs[0][pid] ?? null : null },
  }),
  viewReveal: () => [],
  viewSummary(s, pid) {
    const picks = Object.values(s.inputs[0]) as number[][];
    const n = picks.length;
    const pts = s.data.deck.map((_, c) => picks.reduce((a, p) => a + (p.includes(c) ? s.data.pick - p.indexOf(c) : 0), 0));
    const pickers = s.data.deck.map((_, c) => picks.filter((p) => p.includes(c)).length);
    const order = s.data.deck.map((_, c) => c).sort((a, b) => pts[b] - pts[a]);
    const mine: number[] | undefined = pid ? s.inputs[0][pid] : undefined;
    const split = s.data.deck
      .map((_, c) => c)
      .filter((c) => pickers[c] > 0 && pickers[c] < n)
      .sort((a, b) => pickers[b] * (n - pickers[b]) - pickers[a] * (n - pickers[a]) || pts[b] - pts[a])
      .slice(0, 2);
    const out: Block[] = [];
    if (mine) out.push({ t: 'chips', label: tt('你的排序（只有你看得到）', 'Your ranking (only you see this)'), items: mine.map((c) => s.data.deck[c]) });
    out.push({ t: 'bars', rows: order.filter((c) => pts[c] > 0).map((c) => ({ label: s.data.deck[c], count: pts[c], mine: !!mine?.includes(c) })) });
    out.push({ t: 'note', text: tt(`共 ${n} 人參加；第 1 名得 ${s.data.pick} 分，依序遞減。`, `${n} took part; 1st place earns ${s.data.pick} points, then fewer.`) });
    if (split.length && n > 1) {
      out.push({
        t: 'note',
        text: join(
          split.map((c) => tt(`「${s.data.deck[c].zh}」${pickers[c]} 人選、${n - pickers[c]} 人沒選`, `“${s.data.deck[c].en}”: ${pickers[c]} chose it, ${n - pickers[c]} didn’t`)),
          '；',
        ),
      });
      out.push({ t: 'note', text: tt('分歧最大的價值，最值得聊聊為什麼。', 'The values you disagree on most are the best conversation starters.') });
    }
    return out;
  },
});

/* ================= 默契拍檔 ================= */

export const pairs = staged<{ qs: typeof COMMON_GROUND_QUESTIONS; groups: string[][] }>({
  id: 'pairs',
  name: tt('默契拍檔', 'In Sync'),
  desc: tt('系統兩兩配對，同時回答同一題、看不到對方。答案一樣就得分，不一樣就聊聊為什麼。', 'You are paired up and answer the same question without seeing each other. Match to score; differ and talk about why.'),
  minPlayers: 2,
  maxPlayers: 200,
  bots: true,
  setup(players, ctx, o) {
    const order = shuffle(players.map((p) => p.id), ctx.rng);
    const groups: string[][] = [];
    for (let i = 0; i + 1 < order.length; i += 2) groups.push([order[i], order[i + 1]]);
    if (order.length % 2 === 1) {
      if (groups.length) groups[groups.length - 1].push(order[order.length - 1]);
      else groups.push([order[0]]);
    }
    const qs = shuffle(COMMON_GROUND_QUESTIONS, ctx.rng).slice(0, rounds(o, 5, 3, 15));
    return { steps: qSteps(qs.length), data: { qs, groups } };
  },
  accept: (s, st, _p, v) => (isIndex(v, s.data.qs[st.i].options.length) ? v : undefined),
  onClose(s) {
    const got = s.inputs[s.step];
    let scores = s.scores;
    for (const g of s.data.groups)
      for (let a = 0; a < g.length; a++)
        for (let b = a + 1; b < g.length; b++)
          if (got[g[a]] !== undefined && got[g[a]] === got[g[b]]) scores = addScore(addScore(scores, g[a], 1), g[b], 1);
    return { ...s, scores };
  },
  viewInput(s, st, pid) {
    const g = s.data.groups.find((x) => pid && x.includes(pid));
    const partners = g ? g.filter((id) => id !== pid) : [];
    return {
      focus: partners[0] ?? null,
      title: partners.length ? tt(partners.length > 1 ? '你的拍檔：{p} 和另一位' : '你的拍檔：{p}', partners.length > 1 ? 'Partners: {p} and one more' : 'Your partner: {p}') : null,
      prompt: s.data.qs[st.i].q,
      wait: WAIT,
      input: { kind: 'choice', options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null },
    };
  },
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    const got = s.inputs[s.step];
    const dash = tt('—', '—');
    const rows = s.data.groups
      .map((g) => {
        const vals = g.map((id) => got[id]);
        const match = vals.length > 1 && vals.every((v) => v !== undefined && v === vals[0]);
        return { pids: g, text: join(vals.map((v) => (v === undefined ? dash : q.options[v]))), value: match ? tt('同步！+1', 'In sync! +1') : tt('聊聊為什麼', 'Talk about it'), good: match, mine: !!pid && g.includes(pid) };
      })
      .sort((a, b) => Number(b.mine) - Number(a.mine));
    return [{ t: 'rows', rows }];
  },
  viewSummary(s, pid) {
    const rows = s.data.groups
      .map((g) => ({ pids: g, text: tt(`同步 ${s.scores[g[0]] ?? 0} 次`, `${s.scores[g[0]] ?? 0} in sync`), mine: !!pid && g.includes(pid), n: s.scores[g[0]] ?? 0 }))
      .sort((a, b) => b.n - a.n)
      .map(({ n: _n, ...r }, k) => ({ ...r, good: k === 0 && _n > 0 }));
    return [{ t: 'rows', rows }];
  },
  progress: progressI,
  bot: (s, st, _b, ctx) => randInt(ctx.rng, 0, s.data.qs[st.i].options.length - 1),
});

/* ================= 知識問答王：節慶、聖經入門 ================= */

export const festQuiz = staged<{ qs: (typeof TRIVIA)['festival'] }>({
  id: 'festQuiz',
  name: tt('知識問答王', 'Quiz Time'),
  desc: tt('節慶由來或聖經入門題庫，每題都附一句小解說。排行只公開前三名。', 'Festival or Bible-basics questions, each with a short explanation. Only the top three are shown.'),
  minPlayers: 1,
  maxPlayers: 200,
  bots: true,
  setup(_p, ctx, o) {
    const pack: TriviaPack = o.pack === 'bible' ? 'bible' : 'festival';
    const qs = shuffle(TRIVIA[pack], ctx.rng).slice(0, rounds(o, 10, 3, TRIVIA[pack].length));
    return { steps: qSteps(qs.length), data: { qs } };
  },
  accept: (_s, _st, _p, v) => (isIndex(v, 4) ? v : undefined),
  onClose(s, st) {
    const a = s.data.qs[st.i].answer;
    let scores = s.scores;
    for (const [pid, g] of Object.entries(s.inputs[s.step])) if (g === a) scores = addScore(scores, pid, 1);
    return { ...s, scores };
  },
  viewInput: (s, st, pid) => ({ prompt: s.data.qs[st.i].q, wait: WAIT, input: { kind: 'choice', options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null } }),
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    return [{ t: 'answer', label: tt('答案', 'Answer'), value: q.options[q.answer] }, choiceBars(s, s.step, q.options, pid, (i) => i === q.answer), { t: 'note', text: q.explain }];
  },
  viewSummary: (s, pid) => [scoreBlock(s, pid)],
  progress: progressI,
  bot(s, st, _b, ctx) {
    const a = s.data.qs[st.i].answer;
    if (ctx.rng() < 0.6) return a;
    const wrong = [0, 1, 2, 3].filter((i) => i !== a);
    return wrong[randInt(ctx.rng, 0, 2)];
  },
});

/* ================= 你懂我嗎・雙人版 ================= */

export const couple = staged<{ qs: (typeof COUPLE_QUESTIONS)['light'] }>({
  id: 'couple',
  ranked: false,
  name: tt('你懂我嗎・雙人版', 'Know Me? For Two'),
  desc: tt('兩個人同時回答「我會選」和「我猜你會選」。互相猜中就得分，猜錯就聊聊為什麼。', 'Both answer “my pick” and “my guess for you” at once. Guess right to score; guess wrong and talk it over.'),
  minPlayers: 2,
  maxPlayers: 2,
  bots: false,
  setup(_p, ctx, o) {
    const pool = COUPLE_QUESTIONS[o.level === 'deep' ? 'deep' : 'light'];
    const qs = shuffle(pool, ctx.rng).slice(0, rounds(o, 5, 3, pool.length));
    return { steps: qSteps(qs.length), data: { qs } };
  },
  accept(s, st, _p, v) {
    const n = s.data.qs[st.i].options.length;
    return Array.isArray(v) && v.length === 2 && isIndex(v[0], n) && isIndex(v[1], n) ? [v[0], v[1]] : undefined;
  },
  onClose(s) {
    const got = s.inputs[s.step] as Record<string, [number, number]>;
    let scores = s.scores;
    for (const me of ids(s)) {
      const other = ids(s).find((id) => id !== me);
      if (other && got[me] && got[other] && got[me][1] === got[other][0]) scores = addScore(scores, me, 1);
    }
    return { ...s, scores };
  },
  viewInput: (s, st, pid) => ({
    prompt: s.data.qs[st.i].q,
    wait: WAIT,
    input: { kind: 'dual', a: tt('我會選', 'My pick'), b: tt('我猜對方會選', 'My guess for you'), options: s.data.qs[st.i].options, mine: pid ? s.inputs[s.step][pid] ?? null : null },
  }),
  viewReveal(s, st, pid) {
    const q = s.data.qs[st.i];
    const got = s.inputs[s.step] as Record<string, [number, number]>;
    const rows = ids(s).map((me) => {
      const other = ids(s).find((id) => id !== me);
      const m = got[me];
      const right = !!(m && other && got[other] && m[1] === got[other][0]);
      return {
        pids: [me],
        text: m ? tt(`自己選「${q.options[m[0]].zh}」，猜對方「${q.options[m[1]].zh}」`, `Picked “${q.options[m[0]].en}”, guessed “${q.options[m[1]].en}”`) : tt('沒有作答', 'No answer'),
        value: right ? tt('猜中 +1', 'Right +1') : tt('沒猜中', 'Missed'),
        good: right,
        mine: me === pid,
      };
    });
    const both = rows.every((r) => r.good);
    return [{ t: 'rows', rows }, { t: 'note', text: both ? tt('心有靈犀！', 'Perfectly in tune!') : tt('猜錯的那一題，正好聊聊為什麼。', 'Where you missed, talk about why.') }];
  },
  viewSummary(s) {
    const total = ids(s).reduce((a, id) => a + (s.scores[id] ?? 0), 0);
    const of = s.steps.length * Math.max(1, s.players.length);
    return [
      { t: 'answer', label: tt('你們互相猜中', 'You guessed each other'), value: tt(`${total} / ${of} 次`, `${total} of ${of}`) },
      { t: 'note', text: tt('換一個題庫層級再玩一次，會聊出不一樣的話題。', 'Try the other level next time for new conversations.') },
    ];
  },
  progress: progressI,
});

/* ================= 約會骰子（主持工具） ================= */

export interface DateDiceState {
  players: PlayerRef[];
  dice: number[] | null;
  rerolled: string[];
  saved: number[][];
  rolls: number;
}
export type DateDiceAction = { type: 'roll' } | { type: 'reroll'; die: number } | { type: 'save' };

export const dateDice: GameDef<DateDiceState, DateDiceAction> = {
  id: 'dateDice',
  name: tt('約會骰子', 'Date Dice'),
  desc: tt('擲出地點、預算和主題，組成今天的約會計畫。每人每次可以重擲一顆。', 'Roll a place, a budget and a theme for today’s date. Each person may reroll one die per roll.'),
  minPlayers: 1,
  maxPlayers: 8,
  humansOnly: true,
  init: (players) => ({ players: players.filter((p) => !p.isBot), dice: null, rerolled: [], saved: [], rolls: 0 }),
  act(s, pid, a, ctx) {
    if (!s.players.some((p) => p.id === pid)) return { ok: false, error: 'not_playing' };
    switch (a?.type) {
      case 'roll':
        return { ok: true, state: { ...s, dice: DATE_DICE.map((d) => randInt(ctx.rng, 0, d.faces.length - 1)), rerolled: [], rolls: s.rolls + 1 } };
      case 'reroll': {
        if (!s.dice || !isIndex(a.die, DATE_DICE.length)) return { ok: false, error: 'bad_choice' };
        if (s.rerolled.includes(pid)) return { ok: false, error: 'already_rerolled' };
        const dice = s.dice.slice();
        dice[a.die] = randInt(ctx.rng, 0, DATE_DICE[a.die].faces.length - 1);
        return { ok: true, state: { ...s, dice, rerolled: [...s.rerolled, pid] } };
      }
      case 'save':
        if (!s.dice) return { ok: false, error: 'bad_choice' };
        if (s.saved.some((x) => x.join() === s.dice!.join())) return { ok: true, state: s };
        return { ok: true, state: { ...s, saved: [...s.saved, s.dice].slice(-10) } };
      default:
        return { ok: false, error: 'bad_action' };
    }
  },
  view: (s, pid) => ({
    dice: DATE_DICE.map((d, i) => ({ label: d.label, face: s.dice ? d.faces[s.dice[i]] : null })),
    canReroll: !!s.dice && !!pid && s.players.some((p) => p.id === pid) && !s.rerolled.includes(pid),
    rolls: s.rolls,
    saved: s.saved.map((x) => x.map((f, i) => DATE_DICE[i].faces[f])),
  }),
  isOver: () => false,
  onPlayerLeft: (s, pid) => ({ ...s, players: s.players.filter((p) => p.id !== pid) }),
};
