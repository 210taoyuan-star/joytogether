import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../src/index.ts';
import { GAME_META } from '../src/meta.ts';

test('GAME_META matches GAMES (regenerate meta.ts when adding a game)', () => {
  assert.deepEqual(Object.keys(GAME_META).sort(), Object.keys(GAMES).sort());
  for (const [id, g] of Object.entries(GAMES)) {
    const m = GAME_META[id as keyof typeof GAMES];
    assert.deepEqual(m.name, g.name, id);
    assert.deepEqual(m.desc, g.desc, id);
    assert.equal(m.minPlayers, g.minPlayers, id);
    assert.equal(m.maxPlayers, g.maxPlayers, id);
    assert.equal(!!m.humansOnly, !!g.humansOnly, id);
  }
});
