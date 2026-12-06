import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.ts';

const ok = { kind: 'game', title: '猜猜我是誰', body: '每人寫一個特點，大家猜是誰寫的，猜對得分。', players: '3-6', category: 'icebreak' };

function setup() {
  let now = 1_000_000;
  const s = new Store(':memory:', () => now);
  const a = s.createGuest().user.id;
  const b = s.createGuest().user.id;
  return { s, a, b, advance: (ms: number) => (now += ms) };
}

test('建議表單：格式不對或不當內容直接退回，不會存', () => {
  const { s, a } = setup();
  assert.deepEqual(s.addSuggestion(a, { ...ok, kind: 'x' }), { error: 'bad_suggestion' });
  assert.deepEqual(s.addSuggestion(a, { ...ok, title: '猜' }), { error: 'suggest_title_len' });
  assert.deepEqual(s.addSuggestion(a, { ...ok, body: '太短' }), { error: 'suggest_body_len' });
  assert.deepEqual(s.addSuggestion(a, { ...ok, body: '大家一起來吸毒然後比賽看誰最嗨' }), { error: 'blocked_content' });
  assert.deepEqual(s.addSuggestion(a, { ...ok, body: '有興趣打給我 0912345678 一起玩這個遊戲' }), { error: 'blocked_content' });
  assert.equal(s.mySuggestions(a).length, 0);
});

test('建議表單：重複與商業桌遊會被標記，管理者看到幾人也建議', () => {
  const { s, a, b } = setup();
  const first = s.addSuggestion(a, ok);
  assert.ok(!('error' in first) && first.status === 'pending');
  const again = s.addSuggestion(b, { ...ok, title: '猜猜 我是誰！' });
  assert.ok(!('error' in again) && again.status === 'duplicate' && again.dupOf === first.id);
  const game = s.addSuggestion(b, { ...ok, title: 'Mind Scale' });
  assert.ok(!('error' in game) && game.status === 'duplicate' && game.note?.includes('心中刻度'));
  const brand = s.addSuggestion(b, { ...ok, title: '線上版機密代號', body: '想要像 Codenames 那樣分兩隊猜字' });
  assert.ok(!('error' in brand) && brand.status === 'pending' && brand.flags.includes('brand'));
  const list = s.listSuggestions('pending');
  assert.equal(list.length, 2);
  assert.equal(list.find((x) => x.id === first.id)!.alsoAsked, 1);
});

test('建議表單：每人每天最多 5 則；審核後建議者看得到結果', () => {
  const { s, a, advance } = setup();
  for (let i = 0; i < 5; i++) assert.ok(!('error' in s.addSuggestion(a, { ...ok, title: `點子第${i}號` })));
  assert.deepEqual(s.addSuggestion(a, { ...ok, title: '點子第六號' }), { error: 'too_many_suggestions' });
  advance(86_400_001);
  assert.ok(!('error' in s.addSuggestion(a, { ...ok, title: '點子第六號' })));
  const id = s.mySuggestions(a)[0].id;
  assert.deepEqual(s.reviewSuggestion(id, 'duplicate', ''), { error: 'bad_request' });
  const r = s.reviewSuggestion(id, 'approved', '好點子，排進下一批！');
  assert.ok(!('error' in r) && r.status === 'approved');
  assert.equal(s.mySuggestions(a)[0].note, '好點子，排進下一批！');
});
