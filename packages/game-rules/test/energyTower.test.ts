import { test } from 'node:test';
import assert from 'node:assert/strict';
import { energyTower, seededRng, teamStatus } from '../src/index.ts';
import type { Ctx, PlayerRef, TowerState } from '../src/index.ts';

const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const ctx = (seed = 1): Ctx => ({ rng: seededRng(seed), now: 0, lang: 'zh' });
const ok = (r: ReturnType<typeof energyTower.act>): TowerState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const pick = (s: TowerState, id: string, lane: string, move: string, boost = false) => ok(energyTower.act(s, id, { type: 'pick', lane, move, boost } as any, ctx(), false));
const teamOf = (s: TowerState, t: string) => s.players.filter((p) => p.team === t).map((p) => p.id);

test('分成藍紅兩隊、每人有角色；隊友看得到彼此的安排，對手看不到', () => {
  let s = energyTower.init([P('a'), P('b'), P('c'), P('d')], ctx(), {});
  const [b1, b2] = teamOf(s, 'blue');
  const [r1] = teamOf(s, 'red');
  assert.equal(teamOf(s, 'blue').length, 2);
  assert.equal(new Set(s.players.filter((p) => p.team === 'blue').map((p) => p.role)).size, 2);
  s = pick(s, b1, 'top', 'push');
  const mate = (energyTower.view(s, b2) as any).players.find((p: any) => p.id === b1);
  const foe = (energyTower.view(s, r1) as any).players.find((p: any) => p.id === b1);
  assert.deepEqual(mate.pick, { lane: 'top', move: 'push', boost: false });
  assert.equal(foe.pick, null);
  assert.equal(foe.done, true);
});

test('推進扣掉對方守護才算數；點亮的塔不會被拉回', () => {
  let s = energyTower.init([P('a'), P('b')], ctx(), {});
  const [b] = teamOf(s, 'blue');
  const [r] = teamOf(s, 'red');
  s.lanes.top = 3;
  s = pick(s, b, 'top', 'push');
  s = pick(s, r, 'top', 'guard');
  // 2 人各 1 隊：藍隊推進力 2 或 3，紅隊守護 2 或 3
  const net = s.last!.lanes.top.blue.push - s.last!.lanes.top.red.guard;
  assert.equal(s.lanes.top, 3 + Math.max(0, net));
  s.lanes.mid = 3;
  s.phase = 'plan';
  s.picks = {};
  s = pick(s, b, 'mid', 'push');
  s = pick(s, r, 'top', 'gather');
  assert.ok(s.lanes.mid >= 4);
  assert.equal(s.locks.mid.min, 4);
  assert.equal(teamStatus(s, 'blue').towers >= 1, true);
});

test('收集水晶、能量爆發花 3 顆水晶力量 +2', () => {
  let s = energyTower.init([P('a'), P('b')], ctx(), {});
  const [b] = teamOf(s, 'blue');
  const [r] = teamOf(s, 'red');
  s = pick(s, b, 'mid', 'gather');
  s = pick(s, r, 'mid', 'gather');
  assert.ok(s.crystals.blue >= 2);
  s.crystals.blue = 3;
  s = ok(energyTower.act(s, b, { type: 'next' }, ctx(), true));
  s = pick(s, b, 'bot', 'push', true);
  s = pick(s, r, 'top', 'gather');
  assert.deepEqual(s.last!.boosts, [b]);
  assert.equal(s.crystals.blue, 0);
  assert.ok(s.lanes.bot >= 4);
});

test('兩條路線突破到對方基地就贏；回合用完比塔數', () => {
  let s = energyTower.init([P('a'), P('b')], ctx(), {});
  const [b] = teamOf(s, 'blue');
  const [r] = teamOf(s, 'red');
  s.lanes = { top: 12, mid: 10, bot: 0 };
  s = pick(s, b, 'mid', 'push', false);
  s = pick(s, r, 'bot', 'gather');
  assert.equal(s.winner, 'blue');
  s = ok(energyTower.act(s, b, { type: 'next' }, ctx(), true));
  assert.equal(energyTower.isOver(s), true);
  assert.ok(energyTower.scores!(s)![b] > energyTower.scores!(s)![r]);

  let t = energyTower.init([P('a'), P('b')], ctx(), { rounds: 6 });
  t.round = 6;
  t.lanes = { top: -5, mid: 0, bot: 0 };
  t = pick(t, teamOf(t, 'blue')[0], 'mid', 'gather');
  t = pick(t, teamOf(t, 'red')[0], 'mid', 'gather');
  assert.equal(t.winner, 'red');
});

test('AI 玩家可以把整場玩完；主持人可以跳過', () => {
  const bots = [P('w', true), P('x', true), P('y', true), P('z', true)];
  const c = ctx(5);
  let s = energyTower.init(bots, c, {});
  for (let k = 0; k < 400 && !energyTower.isOver(s); k++) {
    const mv = bots.map((p) => ({ p, a: energyTower.botAction!(s, p.id, c) })).find((m) => m.a);
    s = mv ? ok(energyTower.act(s, mv.p.id, mv.a!, c, false)) : ok(energyTower.act(s, 'w', { type: 'next' }, c, true));
  }
  assert.equal(energyTower.isOver(s), true);
  assert.ok(s.winner);
  let t = energyTower.init([P('a'), P('b'), P('c')], ctx(), {});
  t = ok(energyTower.act(t, 'a', { type: 'skip' }, ctx(), true));
  assert.equal(t.phase, 'reveal');
});
