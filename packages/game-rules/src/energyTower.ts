// 能量塔爭奪戰：原創分隊策略遊戲。藍隊、紅隊在上中下三條路線輸送能量，把路上的能量塔點亮成自己的顏色。
// 不攻擊任何人：「推進」是輸送能量、「守護」是穩住自己這一側、「收集」是幫全隊存能量水晶。
// 每回合大家同時決定，隊友看得到彼此的安排（對手看不到），要開口討論分工。先在兩條路線突破到對方基地的隊伍獲勝。
import type { GameDef, PlayerRef, Text } from './types.ts';
import { shuffle } from './rng.ts';

const tt = (zh: string, en: string): Text => ({ zh, en });

export type Team = 'blue' | 'red';
export const LANES = ['top', 'mid', 'bot'] as const;
export type Lane = (typeof LANES)[number];
export const LANE_NAMES: Record<Lane, Text> = { top: tt('山路', 'Hill Road'), mid: tt('河道', 'River Way'), bot: tt('林道', 'Forest Path') };

export type Move = 'push' | 'guard' | 'gather';
export const MOVE_NAMES: Record<Move, Text> = { push: tt('推進', 'Push'), guard: tt('守護', 'Guard'), gather: tt('收集', 'Gather') };

export type Role = 'vanguard' | 'guardian' | 'courier' | 'conductor';
export const ROLES: Record<Role, { name: Text; icon: string; desc: Text }> = {
  vanguard: { name: tt('開路先鋒', 'Trailblazer'), icon: '🧭', desc: tt('推進力量 3（一般人 2）。', 'Push power 3 (others 2).') },
  guardian: { name: tt('守塔人', 'Keeper'), icon: '🛡️', desc: tt('守護力量 3（一般人 2）。', 'Guard power 3 (others 2).') },
  courier: { name: tt('信差', 'Courier'), icon: '🎒', desc: tt('收集時多拿 1 顆水晶（共 3 顆）。', 'Gathers 3 crystals instead of 2.') },
  conductor: { name: tt('指揮家', 'Conductor'), icon: '🎼', desc: tt('同一路線的隊友每人力量 +1（自己不加）。', 'Each teammate in the same lane gets +1 power.') },
};
const ROLE_ORDER: Role[] = ['vanguard', 'guardian', 'courier', 'conductor'];

/** 路線能量：負數偏藍、正數偏紅。藍隊推進讓數值往 + 走（點亮紅隊這側的塔）。 */
export const TOWER_AT = [4, 8];
export const BASE_AT = 12;
export const BOOST_COST = 3;

export interface EtPlayer extends PlayerRef {
  team: Team;
  role: Role;
}
export interface EtPick {
  lane: Lane;
  move: Move;
  boost: boolean;
}
export interface LaneResult {
  blue: { push: number; guard: number };
  red: { push: number; guard: number };
  shift: number;
}

export interface TowerState {
  players: EtPlayer[];
  /** 各路線目前的能量位置。 */
  lanes: Record<Lane, number>;
  /** 已點亮（不會再被拉回）的位置下限／上限：藍隊點亮的塔讓下限升高，紅隊點亮的讓上限下降。 */
  locks: Record<Lane, { min: number; max: number }>;
  crystals: Record<Team, number>;
  round: number;
  maxRounds: number;
  phase: 'plan' | 'reveal' | 'over';
  picks: Record<string, EtPick>;
  last: { lanes: Record<Lane, LaneResult>; boosts: string[]; gathered: Record<Team, number> } | null;
  /** 個人貢獻（有效推進＋守護＋收集）。 */
  contrib: Record<string, number>;
  winner: Team | 'draw' | null;
}

export type TowerAction = { type: 'pick'; lane: Lane; move: Move; boost?: boolean } | { type: 'next' } | { type: 'skip' };

const other = (t: Team): Team => (t === 'blue' ? 'red' : 'blue');
const dir = (t: Team) => (t === 'blue' ? 1 : -1);
const clampLane = (v: number) => Math.max(-BASE_AT, Math.min(BASE_AT, v));

/** 某隊點亮的塔數（0–2）與是否突破到基地。 */
export function laneScore(v: number, t: Team) {
  const x = v * dir(t);
  return { towers: TOWER_AT.filter((a) => x >= a).length, base: x >= BASE_AT };
}
export function teamStatus(s: Pick<TowerState, 'lanes'>, t: Team) {
  const per = LANES.map((l) => laneScore(s.lanes[l], t));
  return { towers: per.reduce((a, p) => a + p.towers, 0), bases: per.filter((p) => p.base).length };
}

export function powerOf(s: TowerState, p: EtPlayer, pk: EtPick): number {
  let n = 2;
  if (pk.move === 'push' && p.role === 'vanguard') n = 3;
  if (pk.move === 'guard' && p.role === 'guardian') n = 3;
  const conductors = s.players.filter((q) => q.id !== p.id && q.team === p.team && q.role === 'conductor' && s.picks[q.id]?.lane === pk.lane).length;
  return n + conductors;
}

function resolve(s: TowerState) {
  const res = Object.fromEntries(LANES.map((l) => [l, { blue: { push: 0, guard: 0 }, red: { push: 0, guard: 0 }, shift: 0 }])) as Record<Lane, LaneResult>;
  const gathered: Record<Team, number> = { blue: 0, red: 0 };
  const boosts: string[] = [];
  const pool = { ...s.crystals };
  const raw: { p: EtPlayer; pk: EtPick; pw: number }[] = [];
  for (const p of s.players) {
    const pk = s.picks[p.id];
    if (!pk) continue;
    if (pk.move === 'gather') {
      const g = p.role === 'courier' ? 3 : 2;
      gathered[p.team] += g;
      s.contrib[p.id] = (s.contrib[p.id] ?? 0) + g;
      continue;
    }
    let pw = powerOf(s, p, pk);
    // 能量爆發：花全隊 3 顆水晶，力量 +2。水晶用本回合開始前的存量，先送出的人先用。
    if (pk.boost && pool[p.team] >= BOOST_COST) {
      pool[p.team] -= BOOST_COST;
      pw += 2;
      boosts.push(p.id);
    }
    res[pk.lane][p.team][pk.move as 'push' | 'guard'] += pw;
    raw.push({ p, pk, pw });
  }
  for (const l of LANES) {
    const r = res[l];
    const blueNet = Math.max(0, r.blue.push - r.red.guard);
    const redNet = Math.max(0, r.red.push - r.blue.guard);
    r.shift = blueNet - redNet;
    const lock = s.locks[l];
    s.lanes[l] = Math.max(lock.min, Math.min(lock.max, clampLane(s.lanes[l] + r.shift)));
    // 點亮的塔不會被拉回：藍隊越過 +4／+8 後，下限提高到那座塔；紅隊同理。
    for (const a of TOWER_AT) {
      if (s.lanes[l] >= a) lock.min = Math.max(lock.min, a);
      if (s.lanes[l] <= -a) lock.max = Math.min(lock.max, -a);
    }
  }
  // 個人貢獻：推進算有效部分（扣掉對方守護後按比例），守護算擋下的量。
  for (const { p, pk, pw } of raw) {
    const r = res[pk.lane];
    const mine = r[p.team];
    const theirs = r[other(p.team)];
    const share = pk.move === 'push' ? (mine.push > 0 ? Math.max(0, mine.push - theirs.guard) * (pw / mine.push) : 0) : mine.guard > 0 ? Math.min(theirs.push, mine.guard) * (pw / mine.guard) : 0;
    s.contrib[p.id] = (s.contrib[p.id] ?? 0) + Math.round(share);
  }
  s.crystals = { blue: pool.blue + gathered.blue, red: pool.red + gathered.red };
  s.last = { lanes: res, boosts, gathered };
  const b = teamStatus(s, 'blue');
  const rd = teamStatus(s, 'red');
  if (b.bases >= 2 || rd.bases >= 2) s.winner = b.bases === rd.bases ? 'draw' : b.bases > rd.bases ? 'blue' : 'red';
  else if (s.round >= s.maxRounds) {
    const sb = b.bases * 10 + b.towers * 3 + LANES.reduce((a, l) => a + s.lanes[l], 0);
    const sr = rd.bases * 10 + rd.towers * 3 - LANES.reduce((a, l) => a + s.lanes[l], 0);
    s.winner = sb === sr ? 'draw' : sb > sr ? 'blue' : 'red';
  }
  s.phase = 'reveal';
}

const clone = (s: TowerState): TowerState => ({
  ...s,
  lanes: { ...s.lanes },
  locks: { top: { ...s.locks.top }, mid: { ...s.locks.mid }, bot: { ...s.locks.bot } },
  crystals: { ...s.crystals },
  picks: { ...s.picks },
  contrib: { ...s.contrib },
});
const allIn = (s: TowerState) => s.players.every((p) => p.id in s.picks);

export const energyTower: GameDef<TowerState, TowerAction> = {
  id: 'energyTower',
  name: tt('能量塔爭奪戰', 'Energy Tower Clash'),
  desc: tt('藍紅兩隊在三條路線輸送能量，把能量塔點亮成自己的顏色。每人有不同角色，隊友要商量誰推進、誰守護、誰收集水晶。先在兩條路線突破到對方基地就贏！', 'Blue vs red across three lanes: send energy to light up towers in your colour. Each player has a role — plan who pushes, guards and gathers. Break through to the other base on two lanes to win!'),
  minPlayers: 2,
  maxPlayers: 20,

  init(players, ctx, o = {}) {
    const order = shuffle(players, ctx.rng);
    const ps: EtPlayer[] = order.map((p, i) => ({ ...p, team: i % 2 === 0 ? 'blue' : 'red', role: ROLE_ORDER[Math.floor(i / 2) % ROLE_ORDER.length] }));
    const maxRounds = [6, 8, 10].includes(Number(o.rounds)) ? Number(o.rounds) : 8;
    return {
      players: ps,
      lanes: { top: 0, mid: 0, bot: 0 },
      locks: { top: { min: -BASE_AT, max: BASE_AT }, mid: { min: -BASE_AT, max: BASE_AT }, bot: { min: -BASE_AT, max: BASE_AT } },
      crystals: { blue: 0, red: 0 },
      round: 1, maxRounds, phase: 'plan', picks: {}, last: null, contrib: {}, winner: null,
    };
  },

  act(s0, pid, a, _ctx, isHost) {
    const s = clone(s0);
    const me = s.players.find((p) => p.id === pid);
    switch (a?.type) {
      case 'pick': {
        if (!me) return { ok: false, error: 'not_playing' };
        if (s.phase !== 'plan') return { ok: false, error: 'bad_phase' };
        if (!LANES.includes(a.lane) || !(a.move in MOVE_NAMES)) return { ok: false, error: 'bad_choice' };
        // 送出後還沒公布前可以改，方便隊友商量。
        s.picks[pid] = { lane: a.lane, move: a.move, boost: !!a.boost && a.move !== 'gather' };
        if (allIn(s)) resolve(s);
        return { ok: true, state: s };
      }
      case 'next': {
        if (!isHost) return { ok: false, error: 'host_only' };
        if (s.phase !== 'reveal') return { ok: false, error: 'bad_phase' };
        if (s.winner) s.phase = 'over';
        else Object.assign(s, { round: s.round + 1, phase: 'plan', picks: {} });
        return { ok: true, state: s };
      }
      case 'skip': {
        if (!isHost) return { ok: false, error: 'host_only' };
        if (s.phase !== 'plan') return { ok: false, error: 'bad_phase' };
        for (const p of s.players) s.picks[p.id] ??= { lane: 'mid', move: 'gather', boost: false };
        resolve(s);
        return { ok: true, state: s };
      }
      default:
        return { ok: false, error: 'bad_action' };
    }
  },

  view(s, pid) {
    const me = s.players.find((p) => p.id === pid) ?? null;
    const reveal = s.phase !== 'plan';
    return {
      round: s.round,
      maxRounds: s.maxRounds,
      phase: s.phase,
      lanes: s.lanes,
      locks: s.locks,
      crystals: s.crystals,
      me: me && { team: me.team, role: me.role, pick: s.picks[me.id] ?? null },
      players: s.players.map((p) => ({
        id: p.id,
        team: p.team,
        role: p.role,
        done: p.id in s.picks,
        // 隊友的安排看得到；對手的安排要等公布。
        pick: reveal || (me && me.team === p.team) ? s.picks[p.id] ?? null : null,
        contrib: s.contrib[p.id] ?? 0,
      })),
      last: reveal ? s.last : null,
      status: { blue: teamStatus(s, 'blue'), red: teamStatus(s, 'red') },
      winner: s.phase === 'over' || (reveal && s.winner) ? s.winner : null,
    };
  },

  isOver: (s) => s.phase === 'over',

  scores(s) {
    return Object.fromEntries(s.players.map((p) => [p.id, (s.contrib[p.id] ?? 0) + (s.winner === p.team ? 20 : s.winner === 'draw' ? 10 : 0)]));
  },

  botAction(s, botId, ctx) {
    const me = s.players.find((p) => p.id === botId);
    if (!me || s.phase !== 'plan' || botId in s.picks) return null;
    // 優先推進最接近突破的路線，對手逼近的路線就守護；隊伍沒水晶時偶爾收集。
    const lanes = [...LANES].sort((a, b) => s.lanes[b] * dir(me.team) - s.lanes[a] * dir(me.team));
    const danger = LANES.find((l) => s.lanes[l] * dir(me.team) <= -6);
    const r = ctx.rng();
    if (danger && (me.role === 'guardian' || r < 0.4)) return { type: 'pick', lane: danger, move: 'guard', boost: s.crystals[me.team] >= BOOST_COST };
    if (me.role === 'courier' && s.crystals[me.team] < 6 && r < 0.6) return { type: 'pick', lane: 'mid', move: 'gather' };
    const lane = r < 0.6 ? lanes[0] : LANES[Math.floor(ctx.rng() * 3)];
    return { type: 'pick', lane, move: 'push', boost: s.crystals[me.team] >= BOOST_COST * 2 };
  },

  onPlayerLeft(s0, pid) {
    const s = clone(s0);
    s.players = s.players.filter((p) => p.id !== pid);
    delete s.picks[pid];
    if (!s.players.length) return { ...s, phase: 'over', winner: 'draw' };
    if (s.phase === 'plan' && allIn(s)) resolve(s);
    return s;
  },
};
