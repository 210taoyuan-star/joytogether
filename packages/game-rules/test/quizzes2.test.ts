import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VERSE_QS, CLASSICAL_QS, TREASURE_QS, makeLogic, seededRng, GAMES } from '../src/index.ts';

test('經文、古典音樂、故宮題庫：夠 15 題，答案在選項內，選項不重複', () => {
  for (const [name, bank] of [['verse', VERSE_QS], ['classical', CLASSICAL_QS], ['treasure', TREASURE_QS]] as const) {
    assert.ok(bank.length >= 18, name);
    for (const q of bank) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length, q.q.zh);
      assert.equal(new Set(q.options.map((o) => o.zh)).size, q.options.length, q.q.zh);
      assert.ok(q.q.en && q.options.every((o) => o.en), q.q.zh);
    }
  }
  for (const q of VERSE_QS) assert.ok(q.explain?.zh, `經文要有出處：${q.q.zh}`);
});

test('邏輯推理王：推理題和數列題交錯，數列答案符合規律', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const qs = makeLogic(seededRng(seed), 15);
    assert.equal(qs.length, 15);
    for (const q of qs) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
      assert.equal(new Set(q.options.map((o) => o.zh)).size, q.options.length, q.q.zh);
      const m = q.q.zh.match(/^找規律：(.+), \?$/);
      if (!m) continue;
      const seq = m[1]!.split(', ').map(Number);
      const ans = Number(q.options[q.answer]!.zh);
      const d = seq.map((x, i) => (i ? x - seq[i - 1]! : 0)).slice(1);
      const ok =
        d.every((x) => x === d[0]) ? ans - seq[4]! === d[0] :
        seq.every((x, i) => !i || x === seq[i - 1]! * (seq[1]! / seq[0]!)) ? ans === seq[4]! * (seq[1]! / seq[0]!) :
        Number.isInteger(Math.sqrt(seq[0]!)) && seq.every((x, i) => Math.sqrt(x) === Math.sqrt(seq[0]!) + i) ? ans === (Math.sqrt(seq[0]!) + 5) ** 2 :
        d.every((x, i) => x === i + 1) ? ans - seq[4]! === 5 :
        ans - seq[4]! === d[0];
      assert.ok(ok, `${q.q.zh} → ${ans}`);
    }
  }
  assert.ok(GAMES.logicQuiz && GAMES.bibleVerse && GAMES.classicalQuiz && GAMES.treasureQuiz);
});
