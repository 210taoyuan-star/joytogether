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
