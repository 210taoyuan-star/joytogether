import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, SCENES } from '../src/index.ts';

test('情境入口頁：網址不重複、推薦的遊戲都存在、標題描述長度適合搜尋結果', () => {
  assert.equal(new Set(SCENES.map((s) => s.slug)).size, SCENES.length);
  for (const s of SCENES) {
    assert.match(s.slug, /^[a-z0-9-]+$/);
    for (const id of s.games) assert.ok(GAMES[id], `${s.slug}: ${id}`);
    assert.ok(s.games.length >= 4);
    assert.ok(s.description.length <= (s.lang === 'zh' ? 120 : 200), `${s.slug} 描述太長`);
    assert.ok(s.faq.length >= 3);
  }
});
