import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAITH_SCENARIOS, faith, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (seed = 5): Ctx => ({ rng: seededRng(seed), now: 1000, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });
const must = <S>(r: { ok: true; state: S } | { ok: false; error: string }): S => { if (!r.ok) throw new Error(r.error); return r.state; };

test('信心大考驗：答對聖經做法得分，「你會怎麼做」不計分', () => {
  let s: any = faith.init([P('a'), P('b')], ctx(), { rounds: 2 });
  const correct = s.data.orders[0].indexOf(0);
  const wrong = (correct + 1) % 3;
  s = must(faith.act(s, 'a', { type: 'submit', value: [wrong, correct] }, ctx(), false));
  s = must(faith.act(s, 'b', { type: 'submit', value: [correct, wrong] }, ctx(), false));
  assert.deepEqual(faith.scores!(s), { a: 1 });
  const v = faith.view(s, 'a') as StagedView;
  assert.equal(v.phase, 'reveal');
  const ans = v.reveal!.find((b) => b.t === 'answer') as any;
  assert.equal(ans.value.zh, FAITH_SCENARIOS[s.data.picks[0]].options[0].zh);
  assert.ok(v.reveal!.some((b: any) => b.t === 'note' && /聊一聊/.test(b.text.zh)));
  assert.equal(faith.act(s, 'a', { type: 'submit', value: [0] }, ctx(), false).ok, false);
});

test('信心大考驗：正解位置每輪打亂，每題都有經文出處', () => {
  const pos = new Set<number>();
  for (let seed = 1; seed < 20; seed++) pos.add((faith.init([P('a')], ctx(seed), {}) as any).data.orders[0].indexOf(0));
  assert.equal(pos.size, 3);
  for (const sc of FAITH_SCENARIOS) assert.match(sc.ref.zh, /\d+:\d+/);
});

test('信心大考驗：AI 玩家會作答', () => {
  let s: any = faith.init([P('a'), P('bot', true)], ctx(), { rounds: 1 });
  const v = faith.botAction?.(s, 'bot', ctx());
  assert.ok(v);
});
