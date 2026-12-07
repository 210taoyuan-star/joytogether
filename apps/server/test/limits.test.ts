import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConcurrencyLimiter, RateLimiter, clientIp } from '../src/limits.ts';

test('頻率限制：時間窗內超過上限就擋，時間過了重新計算', () => {
  let now = 0;
  const l = new RateLimiter(3, 1000, () => now);
  assert.deepEqual([l.take('a'), l.take('a'), l.take('a'), l.take('a')], [true, true, true, false]);
  assert.equal(l.blocked('a'), true);
  assert.equal(l.take('b'), true, '不同 IP 分開算');
  now = 1000;
  assert.equal(l.blocked('a'), false);
  assert.equal(l.take('a'), true);
  l.sweep();
});

test('同時連線數：關掉連線就釋放名額', () => {
  const c = new ConcurrencyLimiter(2);
  assert.equal(c.acquire('x'), true);
  assert.equal(c.acquire('x'), true);
  assert.equal(c.acquire('x'), false);
  c.release('x');
  assert.equal(c.acquire('x'), true);
});

test('取得真實 IP：優先 Cloudflare，其次 X-Forwarded-For 第一個', () => {
  assert.equal(clientIp({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }, '9.9.9.9'), '1.1.1.1');
  assert.equal(clientIp({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' }, '9.9.9.9'), '2.2.2.2');
  assert.equal(clientIp({}, '9.9.9.9'), '9.9.9.9');
});
