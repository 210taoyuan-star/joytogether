import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiQuiz, commonGround, guessNumber, seededRng, wheel } from '../src/index.ts';
import type { Ctx, PlayerRef } from '../src/index.ts';

const ctx = (seed = 1): Ctx => ({ rng: seededRng(seed), now: 1000, lang: 'zh' });
const A: PlayerRef = { id: 'a', name: '小明', isBot: false };
const B: PlayerRef = { id: 'b', name: '小華', isBot: false };
const BOT: PlayerRef = { id: 'bot', name: 'AI 小樂', isBot: true };

function must<S>(r: { ok: true; state: S } | { ok: false; error: string }): S {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}

test('終極密碼：只能在自己的回合、範圍內猜', () => {
  const s = guessNumber.init([A, B], ctx(), {});
  const first = s.order[0];
  const other = s.order[1];
  assert.deepEqual(guessNumber.act(s, other, { type: 'guess', value: 50 }, ctx(), false), { ok: false, error: 'not_your_turn' });
  assert.deepEqual(guessNumber.act(s, first, { type: 'guess', value: 0 }, ctx(), false), { ok: false, error: 'out_of_range' });
  assert.deepEqual(guessNumber.act(s, first, { type: 'guess', value: 3.5 }, ctx(), false), { ok: false, error: 'out_of_range' });
});

test('終極密碼：範圍縮小，猜中的人踩到，結束後才公開密碼', () => {
  let s = guessNumber.init([A, B], ctx(7), {});
  s = { ...s, secret: 42 };
  const p0 = s.order[0];
  s = must(guessNumber.act(s, p0, { type: 'guess', value: 30 }, ctx(), false));
  assert.equal(s.lo, 31);
  assert.equal((guessNumber.view(s, p0) as { secret: number | null }).secret, null);
  const p1 = s.order[s.turn];
  s = must(guessNumber.act(s, p1, { type: 'guess', value: 60 }, ctx(), false));
  assert.equal(s.hi, 59);
  s = must(guessNumber.act(s, s.order[s.turn], { type: 'guess', value: 42 }, ctx(), false));
  assert.equal(s.loser, p0);
  assert.ok(guessNumber.isOver(s));
  assert.equal((guessNumber.view(s, p0) as { secret: number }).secret, 42);
});

test('終極密碼：AI 只在自己回合出手，且猜在公開範圍內', () => {
  let s = guessNumber.init([A, BOT], ctx(3), {});
  if (s.order[0] !== 'bot') s = must(guessNumber.act(s, 'a', { type: 'guess', value: s.secret === 50 ? 51 : 50 }, ctx(), false));
  if (guessNumber.isOver(s)) return;
  const move = guessNumber.botAction!(s, 'bot', ctx(9));
  assert.ok(move && move.value >= s.lo && move.value <= s.hi);
  assert.equal(guessNumber.botAction!(s, 'a', ctx()), null);
});

test('終極密碼：玩家離開後輪到的人正確，剩一人時中止', () => {
  const C: PlayerRef = { id: 'c', name: '小美', isBot: false };
  let s = guessNumber.init([A, B, C], ctx(), {});
  s = { ...s, order: ['a', 'b', 'c'], turn: 2 };
  s = guessNumber.onPlayerLeft!(s, 'a');
  assert.equal(s.order[s.turn], 'c');
  s = guessNumber.onPlayerLeft!(s, 'b');
  assert.ok(s.aborted && guessNumber.isOver(s));
});

test('幸運大轉盤：只有主持人能轉，結果落在選項內', () => {
  const s = wheel.init([A, B, BOT], ctx(), {});
  assert.deepEqual(wheel.act(s, 'b', { type: 'spin' }, ctx(), false), { ok: false, error: 'host_only' });
  const s2 = must(wheel.act(s, 'a', { type: 'spin' }, ctx(5), true));
  const spin = s2.spins.at(-1)!;
  assert.ok(spin.index >= 0 && spin.index < s2.options.length);
});

test('幸運大轉盤：抽人模式不含 AI，自訂選項會清理', () => {
  let s = wheel.init([A, B, BOT], ctx(), {});
  s = must(wheel.act(s, 'a', { type: 'setPreset', preset: 'players' }, ctx(), true));
  assert.deepEqual(s.options, ['小明', '小華']);
  s = must(wheel.act(s, 'a', { type: 'setOptions', options: ['  唱歌 ', '', 'x'.repeat(50), 3 as unknown as string] }, ctx(), true));
  assert.deepEqual(s.options, ['唱歌', 'x'.repeat(30)]);
  assert.equal(wheel.act(s, 'a', { type: 'setOptions', options: ['只有一個'] }, ctx(), true).ok, false);
});

test('共同點破冰：全員作答後自動公布，可跳過，最後算共同點', () => {
  let s = commonGround.init([A, B], ctx(), { rounds: 3 });
  for (let r = 0; r < 3; r++) {
    s = must(commonGround.act(s, 'a', { type: 'answer', choice: 0 }, ctx(), true));
    assert.equal(s.phase, 'answering');
    s = must(commonGround.act(s, 'b', { type: 'answer', choice: r === 2 ? -1 : 0 }, ctx(), false));
    assert.equal(s.phase, 'reveal');
    assert.equal(commonGround.act(s, 'b', { type: 'next' }, ctx(), false).ok, false);
    s = must(commonGround.act(s, 'a', { type: 'next' }, ctx(), true));
  }
  assert.ok(commonGround.isOver(s));
  const v = commonGround.view(s, 'a') as { summary: { myMatches: { id: string; count: number }[] } };
  assert.deepEqual(v.summary.myMatches, [{ id: 'b', count: 2 }]);
});

test('共同點破冰：離開的人不會卡住公布', () => {
  let s = commonGround.init([A, B], ctx(), {});
  s = must(commonGround.act(s, 'a', { type: 'answer', choice: 1 }, ctx(), true));
  s = commonGround.onPlayerLeft!(s, 'b');
  assert.equal(s.phase, 'reveal');
});

test('AI 入門小學堂：預設每類 2 題，不能跳過，答案公布後才顯示', () => {
  let s = aiQuiz.init([A, BOT], ctx(), {});
  assert.equal(s.questions.length, 8);
  assert.deepEqual(s.questions.map((q) => q.cat), ['myth', 'myth', 'can', 'can', 'privacy', 'privacy', 'scam', 'scam']);
  assert.equal(aiQuiz.act(s, 'a', { type: 'answer', choice: -1 }, ctx(), true).ok, false);
  assert.equal((aiQuiz.view(s, 'a') as { reveal: unknown }).reveal, null);
  s = must(aiQuiz.act(s, 'a', { type: 'answer', choice: s.questions[0].answer }, ctx(), true));
  const bot = aiQuiz.botAction!(s, 'bot', ctx(2))!;
  s = must(aiQuiz.act(s, 'bot', bot, ctx(), false));
  assert.equal(s.phase, 'reveal');
  assert.ok((aiQuiz.view(s, 'a') as { reveal: { correctRate: number } }).reveal.correctRate >= 0.5);
});

test('AI 入門小學堂：個人分數只給本人看', () => {
  let s = aiQuiz.init([A, B], ctx(), { category: 'scam' });
  while (!aiQuiz.isOver(s)) {
    const q = s.questions[s.round];
    s = must(aiQuiz.act(s, 'a', { type: 'answer', choice: q.answer }, ctx(), true));
    s = must(aiQuiz.act(s, 'b', { type: 'answer', choice: (q.answer + 1) % q.options.length }, ctx(), false));
    s = must(aiQuiz.act(s, 'a', { type: 'next' }, ctx(), true));
  }
  const va = aiQuiz.view(s, 'a') as { summary: { myCorrect: number; groupRate: number } };
  const vb = aiQuiz.view(s, 'b') as { summary: { myCorrect: number } };
  const spectator = aiQuiz.view(s, null) as { summary: { myCorrect: number | null } };
  assert.equal(va.summary.myCorrect, 4);
  assert.equal(vb.summary.myCorrect, 0);
  assert.equal(spectator.summary.myCorrect, null);
  assert.equal(va.summary.groupRate, 0.5);
});
