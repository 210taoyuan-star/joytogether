// 人生小鎮：原創的人生模擬遊戲。每人經營一個角色，走過五個人生階段。
// 每個階段：①把 10 小時分配給讀書、工作、朋友、運動、興趣、家人，並可以約一位玩家出去；②遇到一張人生事件卡，二選一；
// ③公布大家的變化。五個階段後，看誰的人生最均衡、最幸福。沒有對錯，是聊天的引子。
import type { Ctx, GameDef, PlayerRef, Text } from './types.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export const LT_HOURS = 10;
export const STAT_KEYS = ['health', 'joy', 'skill', 'money', 'social', 'family'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

export const ACTS = ['study', 'work', 'friends', 'exercise', 'hobby', 'family'] as const;
export type Act = (typeof ACTS)[number];
export type Plan = Record<Act, number>;

export const STAT_NAMES: Record<StatKey, Text> = {
  health: tt('健康', 'Health'), joy: tt('快樂', 'Joy'), skill: tt('知識', 'Skills'),
  money: tt('存款', 'Savings'), social: tt('友誼', 'Friends'), family: tt('家庭', 'Family'),
};
export const ACT_NAMES: Record<Act, Text> = {
  study: tt('讀書進修', 'Study'), work: tt('工作賺錢', 'Work'), friends: tt('陪朋友', 'Friends'),
  exercise: tt('運動', 'Exercise'), hobby: tt('興趣', 'Hobbies'), family: tt('陪家人', 'Family'),
};

export interface Stage {
  name: Text;
  icon: string;
  /** 每項活動在這個階段的效果倍率。 */
  mult: Partial<Record<Act, number>>;
  /** 階段結束時自然流失（健康、友誼、家庭）。 */
  decay: Partial<Stats>;
}
export const STAGES: Stage[] = [
  { name: tt('學生時代', 'School Days'), icon: '🎒', mult: { study: 2, work: 0.4 }, decay: { health: -3, social: -3, family: -2 } },
  { name: tt('青年闖蕩', 'Young Adult'), icon: '🚀', mult: { work: 1.2, friends: 1.2 }, decay: { health: -4, social: -4, family: -3 } },
  { name: tt('成家立業', 'Settling Down'), icon: '🏠', mult: { work: 1.4, family: 1.5 }, decay: { health: -5, social: -4, family: -4 } },
  { name: tt('中年人生', 'Midlife'), icon: '🌳', mult: { work: 1.3, exercise: 1.3 }, decay: { health: -7, social: -4, family: -3 } },
  { name: tt('退休生活', 'Golden Years'), icon: '🌅', mult: { work: 0.5, hobby: 1.5, family: 1.3, exercise: 1.4 }, decay: { health: -9, social: -3, family: -2 } },
];

type Fx = Partial<Stats>;
export interface LifeEvent {
  text: Text;
  options: [{ label: Text; fx: Fx }, { label: Text; fx: Fx }];
}
const ev = (zh: string, en: string, a: [string, string, Fx], b: [string, string, Fx]): LifeEvent => ({
  text: tt(zh, en),
  options: [{ label: tt(a[0], a[1]), fx: a[2] }, { label: tt(b[0], b[1]), fx: b[2] }],
});

/** 人生事件卡：都是生活中常見的選擇，沒有標準答案。 */
export const LIFE_EVENTS: LifeEvent[] = [
  ev('朋友邀你週末去爬山，可是你還有報告沒寫完。', 'A friend invites you hiking, but your report is due.', ['去爬山', 'Go hiking', { health: 6, social: 6, skill: -3 }], ['留下來寫報告', 'Finish the report', { skill: 6, joy: -2 }]),
  ev('公司要派你出國受訓三個月。', 'Work offers you three months of training abroad.', ['去！', 'Go!', { skill: 10, money: 30, family: -6 }], ['留在家人身邊', 'Stay with family', { family: 6, joy: 2 }]),
  ev('你存了一筆錢，要拿來做什麼？', 'You have saved some money. What now?', ['帶家人去旅行', 'Family trip', { money: -40, family: 8, joy: 8 }], ['繼續存起來', 'Keep saving', { money: 20 }]),
  ev('社區在找志工整理公園。', 'The neighbourhood needs volunteers for the park.', ['報名當志工', 'Volunteer', { social: 8, joy: 5, money: -5 }], ['在家休息', 'Rest at home', { health: 3 }]),
  ev('有人找你一起開一家小店。', 'Someone asks you to co-found a small shop.', ['一起創業', 'Start it together', { money: 40, health: -6, social: 4 }], ['先觀望', 'Wait and see', { joy: 2 }]),
  ev('你發現自己最近常常熬夜。', 'You have been staying up late a lot.', ['開始早睡早起', 'Sleep earlier', { health: 8, joy: 2 }], ['趁晚上追劇放鬆', 'Binge shows to relax', { joy: 5, health: -4 }]),
  ev('老同學辦了一場同學會。', 'Old classmates are holding a reunion.', ['參加敘舊', 'Go catch up', { social: 8, joy: 4, money: -10 }], ['傳訊息問候就好', 'Just send a message', { social: 2 }]),
  ev('家裡長輩希望你多回家吃飯。', 'Your elders hope you come home for dinner more.', ['每週回家一次', 'Weekly dinners', { family: 10, joy: 3, money: -5 }], ['過年過節再回去', 'Only on holidays', { money: 5, family: -2 }]),
  ev('你想學一項新技能。', 'You want to learn a new skill.', ['報名線上課程', 'Take an online course', { skill: 8, money: -15 }], ['看免費影片自學', 'Free videos', { skill: 4, joy: 2 }]),
  ev('鄰居送你一隻小貓。', 'A neighbour offers you a kitten.', ['收養牠', 'Adopt it', { joy: 10, family: 4, money: -15 }], ['幫牠找別的主人', 'Find it another home', { social: 3 }]),
  ev('醫生建議你多運動。', 'Your doctor says to exercise more.', ['加入健身房', 'Join a gym', { health: 10, money: -15 }], ['每天散步', 'Walk every day', { health: 5, joy: 2 }]),
  ev('朋友心情不好，半夜打電話給你。', 'A friend calls late at night, feeling low.', ['陪他聊到很晚', 'Talk until late', { social: 10, health: -3 }], ['約他明天見面', 'Meet tomorrow', { social: 5 }]),
  ev('你有一個長假。', 'You have a long holiday.', ['學做一道拿手菜', 'Learn a signature dish', { skill: 4, family: 5, joy: 4 }], ['好好睡飽休息', 'Sleep and recharge', { health: 6, joy: 3 }]),
  ev('公司有升遷機會，但要常常加班。', 'A promotion is available, with long hours.', ['爭取升遷', 'Go for it', { money: 35, skill: 4, family: -5, health: -4 }], ['維持現在的節奏', 'Keep your pace', { joy: 4, family: 3 }]),
  ev('孫子／姪子想學你的興趣。', 'A young relative wants to learn your hobby.', ['每週教他', 'Teach weekly', { family: 8, joy: 6 }], ['送他一本入門書', 'Give them a book', { family: 3, money: -5 }]),
  ev('你收到一封感謝卡，是很久以前幫助過的人寫的。', 'You get a thank-you card from someone you once helped.', ['回信約他喝咖啡', 'Write back and meet', { social: 7, joy: 6 }], ['把卡片收好當紀念', 'Keep it as a memento', { joy: 5 }]),
];

export interface LtPlayer extends PlayerRef {
  stats: Stats;
}
export type LtPhase = 'plan' | 'event' | 'reveal' | 'over';

export interface LifeState {
  players: LtPlayer[];
  stage: number;
  phase: LtPhase;
  plans: Record<string, { plan: Plan; date: string | null }>;
  /** 這個階段每人抽到的事件。 */
  events: Record<string, number>;
  choices: Record<string, 0 | 1>;
  /** 上一次公布：每人的變化與約會配對。 */
  last: { deltas: Record<string, Stats>; dates: { a: string; b: string; mutual: boolean }[] } | null;
  history: Record<string, { stage: number; event: number; choice: 0 | 1 }[]>;
}

export type LifeAction =
  | { type: 'plan'; plan: Plan; date?: string | null }
  | { type: 'choose'; option: 0 | 1 }
  | { type: 'next' }
  | { type: 'skip' };

const START: Stats = { health: 70, joy: 50, skill: 20, money: 20, social: 40, family: 50 };
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const zero = (): Stats => ({ health: 0, joy: 0, skill: 0, money: 0, social: 0, family: 0 });
const EVEN: Plan = { study: 2, work: 2, friends: 2, exercise: 1, hobby: 2, family: 1 };

export function validPlan(p: unknown): p is Plan {
  if (!p || typeof p !== 'object') return false;
  let sum = 0;
  for (const k of ACTS) {
    const v = (p as Record<string, unknown>)[k];
    if (!Number.isInteger(v) || (v as number) < 0) return false;
    sum += v as number;
  }
  return sum === LT_HOURS;
}

/** 一個階段的時間分配帶來的變化（還沒算事件、約會、流失）。 */
export function planEffect(plan: Plan, stage: number, stats: Stats): Stats {
  const m = (a: Act) => (STAGES[stage].mult[a] ?? 1) * plan[a];
  const d = zero();
  d.skill += m('study') * 3;
  d.joy -= plan.study * 0.5;
  d.money += m('work') * 4 * (1 + stats.skill / 100);
  d.joy -= plan.work * 0.5;
  if (plan.work > 6) d.health -= (plan.work - 6) * 3;
  d.social += m('friends') * 3;
  d.joy += plan.friends;
  d.health += m('exercise') * 3;
  d.joy += m('hobby') * 3;
  d.family += m('family') * 3;
  d.joy += plan.family * 0.5;
  return d;
}

/** 人生分數：各項加總，再加上最弱那一項的兩倍（鼓勵均衡）。 */
export function lifeScore(s: Stats): number {
  const vals = STAT_KEYS.map((k) => s[k]);
  return vals.reduce((a, b) => a + b, 0) + 2 * Math.min(...vals);
}

const ids = (s: LifeState) => s.players.map((p) => p.id);
const allIn = (s: LifeState, rec: Record<string, unknown>) => ids(s).every((id) => id in rec);

function dealEvents(s: LifeState, ctx: Ctx) {
  const used = new Set(Object.values(s.history).flat().map((h) => h.event));
  s.events = {};
  for (const p of s.players) {
    const mine = new Set((s.history[p.id] ?? []).map((h) => h.event));
    const pool = LIFE_EVENTS.map((_, i) => i).filter((i) => !mine.has(i));
    const fresh = pool.filter((i) => !used.has(i));
    const from = fresh.length ? fresh : pool;
    s.events[p.id] = from[Math.floor(ctx.rng() * from.length)];
  }
}

function resolveStage(s: LifeState) {
  const deltas: Record<string, Stats> = {};
  for (const p of s.players) {
    const pl = s.plans[p.id]?.plan ?? EVEN;
    const d = planEffect(pl, s.stage, p.stats);
    const e = LIFE_EVENTS[s.events[p.id]];
    const fx = e.options[s.choices[p.id] ?? 0].fx;
    for (const k of STAT_KEYS) d[k] += (fx[k] ?? 0) + (STAGES[s.stage].decay[k] ?? 0);
    deltas[p.id] = d;
  }
  const dates: { a: string; b: string; mutual: boolean }[] = [];
  const seen = new Set<string>();
  for (const p of s.players) {
    const to = s.plans[p.id]?.date;
    if (!to || !deltas[to]) continue;
    const key = [p.id, to].sort().join('|');
    const mutual = s.plans[to]?.date === p.id;
    if (mutual) {
      if (seen.has(key)) continue;
      seen.add(key);
      for (const x of [p.id, to]) (deltas[x].social += 8, (deltas[x].joy += 5));
    } else {
      deltas[p.id].social += 2;
      deltas[to].social += 3;
      deltas[to].joy += 2;
    }
    dates.push({ a: p.id, b: to, mutual });
  }
  for (const p of s.players) {
    const d = deltas[p.id];
    const before = { ...p.stats };
    for (const k of STAT_KEYS) p.stats[k] = clamp(p.stats[k] + d[k]);
    for (const k of STAT_KEYS) d[k] = p.stats[k] - before[k];
    (s.history[p.id] ??= []).push({ stage: s.stage, event: s.events[p.id], choice: s.choices[p.id] ?? 0 });
  }
  s.last = { deltas, dates };
  s.phase = 'reveal';
}

const clone = (s: LifeState): LifeState => ({
  ...s,
  players: s.players.map((p) => ({ ...p, stats: { ...p.stats } })),
  plans: { ...s.plans },
  events: { ...s.events },
  choices: { ...s.choices },
  history: Object.fromEntries(Object.entries(s.history).map(([k, v]) => [k, v.slice()])),
});

/** 每項最高的人得到一個稱號。 */
export const TITLES: Record<StatKey, Text> = {
  health: tt('健康達人', 'Picture of Health'), joy: tt('快樂天使', 'Joy Bringer'), skill: tt('博學專家', 'Know-It-All'),
  money: tt('理財高手', 'Money Wise'), social: tt('人氣王', 'Friend Magnet'), family: tt('顧家好手', 'Family Heart'),
};

export const lifeTown: GameDef<LifeState, LifeAction> = {
  id: 'lifeTown',
  name: tt('人生小鎮', 'Life Town'),
  desc: tt('走過學生、青年、成家、中年、退休五個階段：分配時間、約朋友出去、面對人生選擇。最後看誰的人生最均衡幸福。', 'Live five life stages: split your time, hang out with friends and face life choices. The most balanced, happy life wins.'),
  minPlayers: 2,
  maxPlayers: 30,

  init(players) {
    return {
      players: players.map((p) => ({ ...p, stats: { ...START } })),
      stage: 0, phase: 'plan', plans: {}, events: {}, choices: {}, last: null, history: {},
    };
  },

  act(s0, pid, a, ctx, isHost) {
    const me = s0.players.find((p) => p.id === pid);
    const s = clone(s0);
    switch (a?.type) {
      case 'plan': {
        if (!me) return { ok: false, error: 'not_playing' };
        if (s.phase !== 'plan') return { ok: false, error: 'bad_phase' };
        if (!validPlan(a.plan)) return { ok: false, error: 'bad_plan' };
        const date = a.date && a.date !== pid && s.players.some((p) => p.id === a.date) ? a.date : null;
        s.plans[pid] = { plan: { ...a.plan }, date };
        if (allIn(s, s.plans)) (dealEvents(s, ctx), (s.phase = 'event'));
        return { ok: true, state: s };
      }
      case 'choose': {
        if (!me) return { ok: false, error: 'not_playing' };
        if (s.phase !== 'event') return { ok: false, error: 'bad_phase' };
        if (a.option !== 0 && a.option !== 1) return { ok: false, error: 'bad_choice' };
        s.choices[pid] = a.option;
        if (allIn(s, s.choices)) resolveStage(s);
        return { ok: true, state: s };
      }
      case 'next': {
        if (!isHost) return { ok: false, error: 'host_only' };
        if (s.phase !== 'reveal') return { ok: false, error: 'bad_phase' };
        if (s.stage >= STAGES.length - 1) s.phase = 'over';
        else Object.assign(s, { stage: s.stage + 1, phase: 'plan', plans: {}, events: {}, choices: {} });
        return { ok: true, state: s };
      }
      case 'skip': {
        // 有人離席卡住：沒交的人用平均分配、選第一個選項。
        if (!isHost) return { ok: false, error: 'host_only' };
        if (s.phase === 'plan') {
          for (const id of ids(s)) s.plans[id] ??= { plan: { ...EVEN }, date: null };
          dealEvents(s, ctx);
          s.phase = 'event';
        } else if (s.phase === 'event') {
          for (const id of ids(s)) s.choices[id] ??= 0;
          resolveStage(s);
        } else return { ok: false, error: 'bad_phase' };
        return { ok: true, state: s };
      }
      default:
        return { ok: false, error: 'bad_action' };
    }
  },

  view(s, pid) {
    const me = s.players.find((p) => p.id === pid) ?? null;
    const ev = me && s.phase === 'event' ? LIFE_EVENTS[s.events[me.id]] : null;
    const over = s.phase === 'over';
    const best: Partial<Record<StatKey, string[]>> = {};
    if (over) for (const k of STAT_KEYS) {
      const top = Math.max(...s.players.map((p) => p.stats[k]));
      best[k] = s.players.filter((p) => p.stats[k] === top).map((p) => p.id);
    }
    return {
      stage: s.stage,
      stages: STAGES.map((g) => ({ name: g.name, icon: g.icon })),
      phase: s.phase,
      hours: LT_HOURS,
      me: me && { stats: me.stats, plan: s.plans[me.id] ?? null, choice: s.choices[me.id] ?? null },
      // 別人的分配在公布前看不到；只看得到誰交了。
      done: s.phase === 'plan' ? Object.keys(s.plans) : s.phase === 'event' ? Object.keys(s.choices) : [],
      total: s.players.length,
      event: ev && { text: ev.text, options: ev.options.map((o) => ({ label: o.label, fx: o.fx })) },
      players: s.players.map((p) => ({ id: p.id, stats: p.stats, score: lifeScore(p.stats) })),
      last: s.phase === 'reveal' || over ? s.last && {
        ...s.last,
        events: Object.fromEntries(s.players.map((p) => {
          const h = s.history[p.id]?.at(-1);
          return [p.id, h ? { text: LIFE_EVENTS[h.event].text, pick: LIFE_EVENTS[h.event].options[h.choice].label } : null];
        })),
      } : null,
      titles: over ? best : null,
      lastStage: s.stage >= STAGES.length - 1,
    };
  },

  isOver: (s) => s.phase === 'over',

  scores(s) {
    return Object.fromEntries(s.players.map((p) => [p.id, lifeScore(p.stats)]));
  },

  botAction(s, botId, ctx) {
    if (!s.players.some((p) => p.id === botId)) return null;
    if (s.phase === 'plan' && !s.plans[botId]) {
      const plan: Plan = { study: 0, work: 0, friends: 0, exercise: 0, hobby: 0, family: 0 };
      for (let h = 0; h < LT_HOURS; h++) plan[ACTS[Math.floor(ctx.rng() * ACTS.length)]]++;
      const others = s.players.filter((p) => p.id !== botId);
      const date = others.length && ctx.rng() < 0.6 ? others[Math.floor(ctx.rng() * others.length)].id : null;
      return { type: 'plan', plan, date };
    }
    if (s.phase === 'event' && !(botId in s.choices)) return { type: 'choose', option: ctx.rng() < 0.5 ? 0 : 1 };
    return null;
  },

  onPlayerLeft(s0, pid) {
    const s = clone(s0);
    s.players = s.players.filter((p) => p.id !== pid);
    delete s.plans[pid];
    delete s.choices[pid];
    for (const k of Object.keys(s.plans)) if (s.plans[k].date === pid) s.plans[k] = { ...s.plans[k], date: null };
    if (!s.players.length) return { ...s, phase: 'over' };
    if (s.phase === 'plan' && allIn(s, s.plans)) {
      // 不能在這裡用亂數，事件改由下一位玩家行動時再抽：直接用固定順序發牌。
      s.events = Object.fromEntries(s.players.map((p, i) => [p.id, (s.stage * 3 + i) % LIFE_EVENTS.length]));
      s.phase = 'event';
    } else if (s.phase === 'event' && allIn(s, s.choices)) resolveStage(s);
    return s;
  },
};
