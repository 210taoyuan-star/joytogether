import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AD_SECONDS, FREE_PLAYS, Store } from '../src/store.ts';
import { RoomManager, type Outgoing, type RoomView } from '../src/rooms.ts';
import { seededRng } from '../../../packages/game-rules/src/index.ts';

function clock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

test('訪客註冊後沿用同一筆資料與已用場次；登入、登出、錯誤碼', () => {
  const s = new Store();
  const g = s.createGuest();
  assert.equal(g.user.guest, true);
  s.recordPlay(g.user.id, 'r', 1, 'commonGround');
  const r = s.register(g.token, 'Amy@Example.com', 'password1', 'Amy');
  assert.ok(!('error' in r));
  assert.equal(r.user.id, g.user.id);
  assert.equal(r.user.email, 'amy@example.com');
  assert.equal(s.quota(r.user.id).used, 1);
  assert.equal(s.sessionUser(g.token), null, '舊的訪客登入憑證作廢');
  assert.equal(s.sessionUser(r.token)?.id, r.user.id);

  assert.deepEqual(s.register(null, 'bad', 'password1', ''), { error: 'bad_email' });
  assert.deepEqual(s.register(null, 'b@x.io', 'short', ''), { error: 'weak_password' });
  assert.deepEqual(s.register(null, 'amy@example.com', 'password1', ''), { error: 'email_taken' });
  assert.deepEqual(s.login('amy@example.com', 'wrongpass'), { error: 'bad_login' });
  assert.deepEqual(s.login('nobody@example.com', 'password1'), { error: 'bad_login' });

  const l = s.login(' AMY@example.com ', 'password1');
  assert.ok(!('error' in l));
  assert.equal(l.user.id, g.user.id);
  s.logout(l.token);
  assert.equal(s.sessionUser(l.token), null);
});

test('登入憑證過期後失效', () => {
  const c = clock();
  const s = new Store(':memory:', c.now);
  const g = s.createGuest();
  c.advance(91 * 86_400_000);
  assert.equal(s.sessionUser(g.token), null);
});

test('前三場免費，第四場起要看廣告；同一場不重複扣', () => {
  const s = new Store();
  const { user } = s.createGuest();
  for (let i = 1; i <= FREE_PLAYS; i++) assert.equal(s.recordPlay(user.id, 'room', i, 'g'), 'free');
  assert.equal(s.recordPlay(user.id, 'room', 1, 'g'), 'free', '重送同一場不再扣');
  assert.deepEqual(s.quota(user.id), { used: FREE_PLAYS, free: FREE_PLAYS, left: 0 });
  assert.equal(s.recordPlay(user.id, 'room', FREE_PLAYS + 1, 'g'), 'ad');
});

test('廣告要看滿秒數才算完成，而且只能完成一次', () => {
  const c = clock();
  const s = new Store(':memory:', c.now);
  const { user } = s.createGuest();
  const other = s.createGuest().user;
  const ad = s.startAd(user.id);
  c.advance(AD_SECONDS * 1000 - 1);
  assert.equal(s.completeAd(user.id, ad), false);
  c.advance(1);
  assert.equal(s.completeAd(other.id, ad), false, '別人的廣告不能代領');
  assert.equal(s.completeAd(user.id, ad), true);
  assert.equal(s.completeAd(user.id, ad), false);
});

test('房間：第四場開始時要求看廣告，看完前不能出手，看完後解除', () => {
  const c = clock();
  const s = new Store(':memory:', c.now);
  const inbox = new Map<string, Outgoing[]>();
  const m = new RoomManager({
    send: (pid, msg) => inbox.set(pid, [...(inbox.get(pid) ?? []), msg]),
    rng: seededRng(3),
    now: c.now,
    schedule: () => () => {},
    entitlements: {
      recordPlay: (u, r, n, g) => s.recordPlay(u, r, n, g),
      startAd: (u) => s.startAd(u),
      completeAd: (u, id) => s.completeAd(u, id),
      quota: (u) => s.quota(u),
      adSeconds: AD_SECONDS,
    },
  });
  const view = (pid: string) =>
    (inbox.get(pid) ?? []).filter((x): x is { t: 'snapshot'; room: RoomView } => x.t === 'snapshot').at(-1)!.room;
  const errors = (pid: string) => (inbox.get(pid) ?? []).filter((x) => x.t === 'error').map((x) => (x as { code: string }).code);

  const { user } = s.createGuest();
  const { room, player } = m.create('Amy', 'zh', user.id);
  m.host(room.code, player.id, { op: 'addBot' });
  for (let i = 1; i <= FREE_PLAYS; i++) {
    m.host(room.code, player.id, { op: 'start' });
    assert.equal(view(player.id).me.ad, null, `第 ${i} 場免費`);
    m.host(room.code, player.id, { op: 'lobby' });
  }
  assert.equal(view(player.id).me.quota?.left, 0);

  m.host(room.code, player.id, { op: 'start' });
  assert.equal(view(player.id).phase, 'RUNNING');
  assert.deepEqual(view(player.id).me.ad, { seconds: AD_SECONDS, since: c.now() });

  m.action(room.code, player.id, 'a1', { type: 'anything' });
  assert.ok(errors(player.id).includes('ad_required'));

  m.adDone(room.code, player.id);
  assert.ok(errors(player.id).includes('ad_not_finished'));
  assert.ok(view(player.id).me.ad);

  c.advance(AD_SECONDS * 1000);
  m.adDone(room.code, player.id);
  assert.equal(view(player.id).me.ad, null);
});

test('沒有接資料庫或沒有身分的玩家不計額度', () => {
  const inbox = new Map<string, Outgoing[]>();
  const m = new RoomManager({ send: (pid, msg) => inbox.set(pid, [...(inbox.get(pid) ?? []), msg]), rng: seededRng(1), schedule: () => () => {} });
  const { room, player } = m.create('Amy', 'zh');
  m.host(room.code, player.id, { op: 'addBot' });
  m.host(room.code, player.id, { op: 'start' });
  const snap = (inbox.get(player.id) ?? []).filter((x): x is { t: 'snapshot'; room: RoomView } => x.t === 'snapshot').at(-1)!.room;
  assert.deepEqual(snap.me, { ad: null, quota: null });
});
