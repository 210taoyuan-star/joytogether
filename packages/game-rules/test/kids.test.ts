import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KIDS_CATS, KIDS_QUESTIONS, kidsPics, seededRng } from '../src/index.ts';
import type { Ctx, PlayerRef, StagedView } from '../src/index.ts';

const ctx = (seed = 1): Ctx => ({ rng: seededRng(seed), now: 1000, lang: 'zh' });
const P = (id: string, isBot = false): PlayerRef => ({ id, name: id, isBot });

test('小小看圖王題庫：每類至少 8 題，答案都在選項範圍內', () => {
  for (const c of KIDS_CATS) assert.ok(KIDS_QUESTIONS.filter((q) => q.cat === c).length >= 8, c);
  for (const q of KIDS_QUESTIONS) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length, q.q.zh);
    assert.ok(q.q.zh && q.q.en);
  }
});

test('小小看圖王：可以選題目類型；選項打亂後答案仍正確；答對拿星星、答錯不扣分', () => {
  let s = kidsPics.init([P('a'), P('b')], ctx(2), { category: 'count', rounds: 5 });
  assert.equal(s.data.qs.length, 5);
  assert.ok(s.data.qs.every((q) => q.cat === 'count'));
  for (const q of s.data.qs) {
    const orig = KIDS_QUESTIONS.find((x) => x.q.zh === q.q.zh && x.pic === q.pic)!;
    assert.deepEqual(q.options[q.answer], orig.options[orig.answer]);
  }
  const v = kidsPics.view(s, 'a') as StagedView;
  assert.equal(JSON.stringify(v).includes('"answer"'), false);
  const a = s.data.qs[0].answer;
  s = (kidsPics.act(s, 'a', { type: 'submit', value: a }, ctx(), false) as any).state;
  s = (kidsPics.act(s, 'b', { type: 'submit', value: (a + 1) % s.data.qs[0].options.length }, ctx(), false) as any).state;
  assert.deepEqual(kidsPics.scores!(s), { a: 1 });
});

test('小小看圖王：AI 玩家可以一起玩', () => {
  let s = kidsPics.init([P('a'), P('bot', true)], ctx(), { rounds: 3 });
  const act = kidsPics.botAction!(s, 'bot', ctx());
  assert.ok(act);
  s = (kidsPics.act(s, 'bot', act, ctx(), false) as any).state;
  assert.ok(s.inputs[0].bot !== undefined);
});
