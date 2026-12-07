import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, SCENE_GROUPS, SCENE_AUDIENCES, SCENE_GOALS, SCENE_TIMES } from '../src/index.ts';

test('every scene is tagged on every filter', () => {
    for (const s of SCENES) {
      assert.ok(SCENE_GROUPS.some((g) => g.id === s.group), s.slug);
      assert.ok(s.who.length > 0, s.slug);
      assert.ok(s.goals.length > 0, s.slug);
      assert.ok(s.time.length > 0, s.slug);
      assert.ok(s.label.length > 0, s.slug);
    }
});
test('every filter option matches at least one Chinese scene', () => {
    const zh = SCENES.filter((s) => s.lang === 'zh');
    for (const g of SCENE_GROUPS) assert.ok(zh.some((s) => s.group === g.id), g.id);
    for (const a of SCENE_AUDIENCES) assert.ok(zh.some((s) => s.who.includes(a.id)), a.id);
    for (const g of SCENE_GOALS) assert.ok(zh.some((s) => s.goals.includes(g.id)), g.id);
    for (const t of SCENE_TIMES) assert.ok(zh.some((s) => s.time.includes(t.id)), t.id);
});

test('every game has a 3-step animated intro in both languages', async () => {
  const { HOW_TO, GAMES } = await import('../src/index.ts');
  for (const id of Object.keys(GAMES)) {
    const steps = HOW_TO[id as keyof typeof HOW_TO];
    assert.ok(steps && steps.length === 3, id);
    for (const s of steps) assert.ok(s.icon && s.text.zh && s.text.en, id);
  }
});

test('quiz and icebreaker banks have enough questions for 15 rounds', async () => {
  const R = await import('../src/index.ts');
  const banks: [string, unknown[]][] = [
    ['COMMON_GROUND', R.COMMON_GROUND_QUESTIONS], ['MAJORITY', R.MAJORITY_QUESTIONS], ['WHO_MOST', R.WHO_MOST_PROMPTS],
    ['ESTIMATE', R.ESTIMATE_QUESTIONS], ['festival', R.TRIVIA.festival], ['bible', R.TRIVIA.bible],
  ];
  for (const [name, b] of banks) assert.ok(b.length >= 20, `${name} has ${b.length}`);
  const players = Array.from({ length: 4 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, isBot: false }));
  for (const id of ['geoQuiz', 'wordQuiz', 'idiomQuiz', 'animalQuiz', 'emojiQuiz', 'bibleWho', 'majority', 'whoMost', 'estimate', 'commonGround', 'pairs', 'festQuiz']) {
    const g = (R.GAMES as Record<string, { init: (p: unknown, c: unknown, o: unknown) => { data?: { qs?: unknown[]; prompts?: unknown[] } } }>)[id]!;
    const s = g.init(players, { rng: R.seededRng(3), now: () => 0 }, { rounds: 15 });
    const n = s.data?.qs?.length ?? s.data?.prompts?.length;
    if (n !== undefined) assert.equal(n, 15, id);
  }
});
