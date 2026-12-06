import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tycoon, rentOf, netWorth, TYCOON_START_CASH, TYCOON_SALARY, TYCOON_BOARD, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, TycoonState } from '../src/index.ts';

const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
/** 依序吐出指定骰子點數（1..6）的亂數來源。 */
const dice = (...faces: number[]): Ctx => {
  const q = [...faces];
  return { rng: () => ((q.shift() ?? 1) - 1) / 6 + 0.01, now: 0, lang: 'zh' };
};
const ok = (r: ReturnType<typeof tycoon.act>): TycoonState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const act = (s: TycoonState, pid: string, a: any, c: Ctx = dice(), host = false) => ok(tycoon.act(s, pid, a, c, host));

const start = () => tycoon.init([P('a'), P('b'), P('c')], dice(), { rounds: 8 });

test('擲骰移動、停在空店可以買', () => {
  let s = start();
  s = act(s, 'a', { type: 'roll' }, dice(1, 2)); // 0 → 3 古早味糖果店
  assert.equal(s.players[0].pos, 3);
  assert.equal(s.phase, 'buy');
  assert.equal(tycoon.act(s, 'b', { type: 'buy' }, dice(), false).ok, false);
  s = act(s, 'a', { type: 'buy' });
  assert.equal(s.owner[3], 'a');
  assert.equal(s.players[0].cash, TYCOON_START_CASH - 60);
  assert.equal(s.phase, 'roll');
  assert.equal(s.players[s.turn].id, 'b');
});

test('停在別人的店要付租金，整區到手租金加倍', () => {
  let s = start();
  s.owner[3] = 'a';
  s = act(s, 'a', { type: 'roll' }, dice(1, 1)); // a → 2 商機卡（rng 第三個值抽卡）
  s.turn = 1;
  s.phase = 'roll';
  s = act(s, 'b', { type: 'roll' }, dice(1, 2)); // b → 3
  assert.equal(s.players[1].cash, TYCOON_START_CASH - 6);
  assert.equal(rentOf({ owner: { 1: 'a', 3: 'a', 4: 'a' }, branches: {} }, 3), 12);
  assert.equal(rentOf({ owner: { 1: 'a', 3: 'a', 4: 'a' }, branches: { 3: 2 } }, 3), 72);
});

test('不買就暗標拍賣：看不到別人的出價，最高價得標', () => {
  let s = start();
  s = act(s, 'a', { type: 'roll' }, dice(2, 3)); // → 5 腳踏車行
  s = act(s, 'a', { type: 'pass' });
  assert.equal(s.phase, 'auction');
  s = act(s, 'b', { type: 'bid', value: 80 });
  const va = tycoon.view(s, 'a') as any;
  assert.deepEqual(va.auction.done, ['b']);
  assert.equal(va.auction.mine, null);
  assert.equal(va.auction.bids, undefined);
  assert.equal((tycoon.view(s, 'b') as any).auction.mine, 80);
  assert.equal(tycoon.act(s, 'c', { type: 'bid', value: 5000 }, dice(), false).ok, false);
  s = act(s, 'c', { type: 'bid', value: 70 });
  s = act(s, 'a', { type: 'bid', value: 0 });
  assert.equal(s.owner[5], 'b');
  assert.equal(s.players[1].cash, TYCOON_START_CASH - 80);
  assert.equal(s.players[s.turn].id, 'b');
});

test('經過起點領補助；整區後才能開分店', () => {
  let s = start();
  s.players[0].pos = 22;
  s = act(s, 'a', { type: 'roll' }, dice(1, 3)); // 22 → 2，經過起點
  assert.equal(s.players[0].pos, 2);
  assert.ok(s.players[0].cash >= TYCOON_START_CASH + TYCOON_SALARY - 50);
  let t = start();
  t.owner = { 1: 'a', 3: 'a' };
  assert.equal(tycoon.act(t, 'a', { type: 'branch', sq: 1 }, dice(), false).ok, false);
  t.owner[4] = 'a';
  t = act(t, 'a', { type: 'branch', sq: 1 });
  assert.equal(t.branches[1], 1);
  assert.equal(t.players[0].cash, TYCOON_START_CASH - 50);
  assert.equal(netWorth(t, 'a'), TYCOON_START_CASH - 50 + 60 + 60 + 80 + 50);
});

test('付不出租金會先賣店，還不夠就退出；剩一人時結束', () => {
  let s = tycoon.init([P('a'), P('b')], dice(), {});
  s.owner = { 22: 'b', 23: 'b' };
  s.branches = { 23: 3 };
  s.owner[1] = 'a';
  s.players[0].cash = 100;
  s.players[0].pos = 20;
  s = act(s, 'a', { type: 'roll' }, dice(1, 2)); // → 23，租金 30*25=750
  assert.equal(s.players[0].out, true);
  assert.equal(s.owner[1], undefined);
  assert.equal(s.players[1].cash, TYCOON_START_CASH + 130);
  assert.equal(tycoon.isOver(s), true);
});

test('打完指定圈數結束；主持人可以跳過卡住的人和結束遊戲', () => {
  let s = tycoon.init([P('a'), P('b')], dice(), { rounds: 8 });
  assert.equal(s.maxRounds, 8);
  assert.equal(tycoon.act(s, 'b', { type: 'skip' }, dice(), false).ok, false);
  s = act(s, 'b', { type: 'skip' }, dice(3, 3), true); // 幫 a 擲 → 6 休息站
  assert.equal(s.players[0].pos, 6);
  assert.equal(s.players[s.turn].id, 'b');
  s = act(s, 'b', { type: 'end' }, dice(), true);
  assert.equal(tycoon.isOver(s), true);
  const sc = tycoon.scores!(s)!;
  assert.equal(sc.a, TYCOON_START_CASH);
});

test('AI 玩家可以自己玩完一整場', () => {
  const bots = [P('x', true), P('y', true), P('z', true)];
  const c: Ctx = { rng: seededRng(7), now: 0, lang: 'zh' };
  let s = tycoon.init(bots, c, { rounds: 8 });
  for (let k = 0; k < 3000 && !tycoon.isOver(s); k++) {
    const mv = bots.map((b) => ({ b, a: tycoon.botAction!(s, b.id, c) })).find((m) => m.a);
    assert.ok(mv, `卡住了：${s.phase}`);
    s = ok(tycoon.act(s, mv!.b.id, mv!.a!, c, false));
  }
  assert.equal(tycoon.isOver(s), true);
  assert.equal(TYCOON_BOARD.length, 24);
});

test('有人離開：輪到他就交給下一位，拍賣少了他也能結算', () => {
  let s = start();
  s = act(s, 'a', { type: 'roll' }, dice(2, 3));
  s = act(s, 'a', { type: 'pass' });
  s = act(s, 'a', { type: 'bid', value: 10 });
  s = act(s, 'b', { type: 'bid', value: 20 });
  s = tycoon.onPlayerLeft!(s, 'c');
  assert.equal(s.owner[5], 'b');
  let t = start();
  t = tycoon.onPlayerLeft!(t, 'a');
  assert.equal(t.players[t.turn].id, 'b');
  assert.equal(t.phase, 'roll');
});
