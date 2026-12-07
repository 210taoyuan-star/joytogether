import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lifeTown, lifeScore, planEffect, seededRng, LIFE_EVENTS, LT_STAGES } from '../src/index.ts';
import type { Ctx, LifeState, PlayerRef } from '../src/index.ts';

const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const ctx = (seed = 3): Ctx => ({ rng: seededRng(seed), now: 0, lang: 'zh' });
const ok = (r: ReturnType<typeof lifeTown.act>): LifeState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const plan = (o: Partial<Record<string, number>> = {}) => ({ study: 2, work: 2, friends: 2, exercise: 2, hobby: 1, family: 1, ...o });

test('時間要剛好分配 10 小時；交齊才發人生事件', () => {
  let s = lifeTown.init([P('a'), P('b')], ctx());
  assert.equal(lifeTown.act(s, 'a', { type: 'plan', plan: plan({ study: 5 }) }, ctx(), false).ok, false);
  assert.equal(lifeTown.act(s, 'a', { type: 'plan', plan: plan({ study: -1, work: 5 }) }, ctx(), false).ok, false);
  s = ok(lifeTown.act(s, 'a', { type: 'plan', plan: plan(), date: 'b' }, ctx(), false));
  assert.equal(s.phase, 'plan');
  const vb = lifeTown.view(s, 'b') as any;
  assert.deepEqual(vb.done, ['a']);
  assert.equal(JSON.stringify(vb).includes('"date"'), false, '公布前看不到別人約誰');
  s = ok(lifeTown.act(s, 'b', { type: 'plan', plan: plan(), date: 'a' }, ctx(), false));
  assert.equal(s.phase, 'event');
  assert.ok((lifeTown.view(s, 'a') as any).event.options.length === 2);
});

test('雙向約出去友誼大增；選完事件後公布變化', () => {
  let s = lifeTown.init([P('a'), P('b'), P('c')], ctx());
  s = ok(lifeTown.act(s, 'a', { type: 'plan', plan: plan(), date: 'b' }, ctx(), false));
  s = ok(lifeTown.act(s, 'b', { type: 'plan', plan: plan(), date: 'a' }, ctx(), false));
  s = ok(lifeTown.act(s, 'c', { type: 'plan', plan: plan(), date: 'a' }, ctx(), false));
  for (const id of ['a', 'b', 'c']) s = ok(lifeTown.act(s, id, { type: 'choose', option: 0 }, ctx(), false));
  assert.equal(s.phase, 'reveal');
  assert.deepEqual(s.last!.dates.map((d) => d.mutual), [true, false]);
  const v = lifeTown.view(s, 'c') as any;
  assert.ok(v.last.events.a.text.zh.length > 0);
  assert.equal(lifeTown.act(s, 'a', { type: 'next' }, ctx(), false).ok, false);
  s = ok(lifeTown.act(s, 'a', { type: 'next' }, ctx(), true));
  assert.equal(s.stage, 1);
  assert.equal(s.phase, 'plan');
});

test('學生時代讀書效果加倍；工作超過 6 小時傷健康；均衡的人生分數較高', () => {
  const st = { health: 50, joy: 50, skill: 0, money: 0, social: 50, family: 50 };
  assert.equal(planEffect(plan({ study: 4, work: 0, hobby: 2 }), 0, st).skill, 24);
  assert.ok(planEffect({ study: 0, work: 10, friends: 0, exercise: 0, hobby: 0, family: 0 }, 1, st).health < 0);
  assert.ok(lifeScore({ health: 50, joy: 50, skill: 50, money: 50, social: 50, family: 50 }) > lifeScore({ health: 100, joy: 100, skill: 100, money: 0, social: 0, family: 0 }));
});

test('五個階段後結束，每項最高的人拿到稱號；AI 可以自己玩完', () => {
  const ps = [P('x', true), P('y', true), P('h')];
  const c = ctx(9);
  let s = lifeTown.init(ps, c);
  for (let k = 0; k < 200 && !lifeTown.isOver(s); k++) {
    const bot = ps.filter((p) => p.isBot).map((p) => ({ p, a: lifeTown.botAction!(s, p.id, c) })).find((m) => m.a);
    if (bot) s = ok(lifeTown.act(s, bot.p.id, bot.a!, c, false));
    else if (s.phase === 'plan') s = ok(lifeTown.act(s, 'h', { type: 'plan', plan: plan() }, c, false));
    else if (s.phase === 'event') s = ok(lifeTown.act(s, 'h', { type: 'choose', option: 1 }, c, false));
    else s = ok(lifeTown.act(s, 'h', { type: 'next' }, c, true));
  }
  assert.equal(lifeTown.isOver(s), true);
  assert.equal(s.history.h.length, LT_STAGES.length);
  assert.equal(new Set(s.history.h.map((x) => x.event)).size, LT_STAGES.length, '同一人不會抽到重複事件');
  const v = lifeTown.view(s, 'h') as any;
  assert.ok(v.titles.health.length >= 1);
  for (const p of s.players) for (const val of Object.values(p.stats)) assert.ok(val >= 0 && val <= 100);
  assert.ok(LIFE_EVENTS.length >= 15);
});

test('主持人可以替卡住的人跳過；有人離開也能繼續', () => {
  let s = lifeTown.init([P('a'), P('b'), P('c')], ctx());
  s = ok(lifeTown.act(s, 'a', { type: 'plan', plan: plan(), date: 'c' }, ctx(), false));
  s = ok(lifeTown.act(s, 'a', { type: 'skip' }, ctx(), true));
  assert.equal(s.phase, 'event');
  s = ok(lifeTown.act(s, 'a', { type: 'choose', option: 1 }, ctx(), false));
  s = lifeTown.onPlayerLeft!(s, 'b');
  s = ok(lifeTown.act(s, 'c', { type: 'choose', option: 0 }, ctx(), false));
  assert.equal(s.phase, 'reveal');
  assert.equal(s.players.length, 2);
});
