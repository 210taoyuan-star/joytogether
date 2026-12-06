import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, GAME_GROUPS, GAME_MINUTES, NO_FILTER, filterGames } from '../src/index.ts';

const ids = (r: { ids: string[] }[]) => r.flatMap((g) => g.ids);

test('找遊戲：每個遊戲都有預估時間；不篩選時全部列出', () => {
  for (const id of Object.keys(GAMES)) assert.ok(GAME_MINUTES[id as keyof typeof GAME_MINUTES] > 0, id);
  assert.equal(ids(filterGames(GAMES, GAME_GROUPS, NO_FILTER)).length, GAME_GROUPS.flatMap((g) => g.ids).length);
});

test('找遊戲：依目的、長度、人數、AI、關鍵字篩選', () => {
  const enc = GAME_GROUPS.findIndex((g) => g.name.zh === '鼓勵感恩');
  assert.deepEqual(ids(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, group: enc })), ['praise', 'gratitude', 'newYear']);
  for (const id of ids(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, length: 'short' }))) assert.ok(GAME_MINUTES[id as 'wheel'] <= 10);
  const two = ids(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, seats: { all: 2, humans: 2 } }));
  assert.ok(two.includes('couple') && !two.includes('praise'));
  assert.ok(!ids(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, aiOk: true })).includes('praise'));
  assert.deepEqual(ids(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, query: '讚美' })), ['praise']);
  assert.deepEqual(ids(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, query: 'mind scale' })), ['spectrum']);
  assert.equal(filterGames(GAMES, GAME_GROUPS, { ...NO_FILTER, query: 'zzzz' }).length, 0);
});
