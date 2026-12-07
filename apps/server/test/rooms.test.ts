import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager, CAPACITY, type Outgoing, type RoomView } from '../src/rooms.ts';
import { seededRng } from '../../../packages/game-rules/src/index.ts';

function setup() {
  const inbox = new Map<string, Outgoing[]>();
  const timers: (() => void)[] = [];
  let now = 1_000_000;
  const m = new RoomManager({
    send: (pid, msg) => inbox.set(pid, [...(inbox.get(pid) ?? []), msg]),
    rng: seededRng(11),
    now: () => now,
    schedule: (fn) => {
      timers.push(fn);
      return () => {
        const i = timers.indexOf(fn);
        if (i >= 0) timers.splice(i, 1);
      };
    },
  });
  const last = (pid: string) => inbox.get(pid)?.at(-1);
  const view = (pid: string) => {
    const snaps = (inbox.get(pid) ?? []).filter((x): x is { t: 'snapshot'; room: RoomView } => x.t === 'snapshot');
    return snaps.at(-1)!.room;
  };
  const runBots = () => {
    let guard = 0;
    while (timers.length && guard++ < 200) timers.shift()!();
  };
  return { m, inbox, last, view, runBots, advance: (ms: number) => (now += ms) };
}

test('建房、加入、同名自動加編號', () => {
  const { m, view } = setup();
  const { room, player: host } = m.create('Amy', 'zh');
  assert.match(room.code, /^\d{4}$/);
  const r = m.join(room.code, 'Amy', 'zh');
  assert.ok(!('error' in r));
  assert.equal(r.player.name, 'Amy2');
  assert.equal(view(host.id).players.length, 2);
  assert.deepEqual(m.join('0000', 'x', 'zh'), { error: 'room_not_found' });
});

test('名字會清掉控制字元並限制長度', () => {
  const { m } = setup();
  const { player } = m.create('  \u0000超級無敵長的名字一二三四五六七八  ', 'zh');
  assert.equal(player.name, '超級無敵長的名字一二三四');
});

test('房間人數上限含 AI 座位', () => {
  const { m } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  for (let i = 0; i < 4; i++) m.host(room.code, host.id, { op: 'addBot' });
  for (let i = 0; i < CAPACITY - 5; i++) assert.ok(!('error' in m.join(room.code, `p${i}`, 'zh')));
  assert.deepEqual(m.join(room.code, 'late', 'zh'), { error: 'room_full' });
});

test('只有主持人能開始；一位真人加 AI 就能玩終極密碼到結束', () => {
  const { m, last, view, runBots } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  const other = m.join(room.code, 'Ben', 'zh');
  assert.ok(!('error' in other));
  m.host(room.code, other.player.id, { op: 'start' });
  assert.deepEqual(last(other.player.id), { t: 'error', code: 'host_only' });
  m.leave(room.code, other.player.id);

  m.host(room.code, host.id, { op: 'selectGame', gameId: 'guessNumber' });
  m.host(room.code, host.id, { op: 'start' });
  assert.deepEqual(last(host.id), { t: 'error', code: 'need_players' });
  m.host(room.code, host.id, { op: 'addBot' });
  m.host(room.code, host.id, { op: 'start' });
  assert.equal(room.phase, 'RUNNING');

  for (let i = 0; i < 200 && room.phase === 'RUNNING'; i++) {
    runBots();
    const g = view(host.id).game as { currentPlayerId: string | null; lo: number };
    if (g.currentPlayerId === host.id) m.action(room.code, host.id, `a${i}`, { type: 'guess', value: g.lo });
  }
  assert.equal(room.phase, 'RESULTS');
  assert.equal(typeof (view(host.id).game as { secret: number }).secret, 'number');
});

test('同一個動作 ID 只處理一次', () => {
  const { m, view } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  m.host(room.code, host.id, { op: 'selectGame', gameId: 'wheel' });
  m.host(room.code, host.id, { op: 'start' });
  m.action(room.code, host.id, 'same', { type: 'spin' });
  m.action(room.code, host.id, 'same', { type: 'spin' });
  assert.equal((view(host.id).game as { history: unknown[] }).history.length, 1);
});

test('遊戲中加入的人先觀戰，不能作答；下一場才加入', () => {
  const { m, last } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  m.host(room.code, host.id, { op: 'selectGame', gameId: 'aiQuiz' });
  m.host(room.code, host.id, { op: 'start' });
  const late = m.join(room.code, 'Late', 'zh');
  assert.ok(!('error' in late));
  assert.equal(late.player.spectator, true);
  m.action(room.code, late.player.id, 'x', { type: 'answer', choice: 0 });
  assert.deepEqual(last(late.player.id), { t: 'error', code: 'spectator' });
  m.host(room.code, host.id, { op: 'lobby' });
  m.host(room.code, host.id, { op: 'start' });
  assert.equal(late.player.spectator, false);
});

test('斷線後用憑證重連回到同一座位；主持人斷線過久會移交', () => {
  const { m, advance } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  const b = m.join(room.code, 'Ben', 'zh');
  assert.ok(!('error' in b));
  m.disconnect(room.code, host.id);
  assert.equal(m.resume(room.code, 'wrong-token'), null);
  const back = m.resume(room.code, host.token);
  assert.equal(back?.player.id, host.id);
  m.disconnect(room.code, host.id);
  advance(61_000);
  m.sweep();
  assert.equal(room.hostId, b.player.id);
});

test('主持人可以踢人；所有真人離開後房間刪除', () => {
  const { m, last } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  const b = m.join(room.code, 'Ben', 'zh');
  assert.ok(!('error' in b));
  m.host(room.code, host.id, { op: 'kick', playerId: b.player.id });
  assert.deepEqual(last(b.player.id), { t: 'kicked' });
  assert.equal(room.players.length, 1);
  m.host(room.code, host.id, { op: 'addBot' });
  m.leave(room.code, host.id);
  assert.equal(m.rooms.has(room.code), false);
});

test('房間排行榜：計分遊戲結束時累加一次，AI 另外標示', () => {
  const { m, view, runBots } = setup();
  const { room, player: host } = m.create('Amy', 'zh');
  m.host(room.code, host.id, { op: 'addBot' });
  m.host(room.code, host.id, { op: 'selectGame', gameId: 'majority', options: { rounds: 3 } });
  m.host(room.code, host.id, { op: 'start' });
  for (let r = 0; r < 3; r++) {
    m.action(room.code, host.id, `a${r}`, { type: 'submit', value: 0 });
    runBots();
    m.action(room.code, host.id, `n${r}`, { type: 'next' });
  }
  const v = view(host.id);
  assert.equal(v.phase, 'RESULTS');
  assert.equal(v.board.length, 2);
  assert.ok(v.board.some((r) => r.isBot));
  const amy = v.board.find((r) => r.id === host.id)!;
  assert.equal(amy.games, 1);
  m.host(room.code, host.id, { op: 'lobby' });
  assert.equal(view(host.id).board.find((r) => r.id === host.id)!.games, 1, '回大廳不重複加分');
});

test('只限真人的遊戲：AI 這一場觀戰，人數只算真人', () => {
  const { m, view, last } = setup();
  const { room, player: host } = m.create('Amy', 'zh');
  m.host(room.code, host.id, { op: 'addBot' });
  m.host(room.code, host.id, { op: 'addBot' });
  m.host(room.code, host.id, { op: 'selectGame', gameId: 'whoMost' });
  m.host(room.code, host.id, { op: 'start' });
  assert.deepEqual(last(host.id), { t: 'error', code: 'need_players' });
  const b = m.join(room.code, 'Ben', 'zh');
  const c = m.join(room.code, 'Cy', 'zh');
  assert.ok(!('error' in b) && !('error' in c));
  m.host(room.code, host.id, { op: 'start' });
  const v = view(host.id);
  assert.equal(v.phase, 'RUNNING');
  assert.equal(v.players.filter((p) => p.isBot && p.spectator).length, 2);
});

test('名字含違規字會換成預設名字', async () => {
  const { cleanName } = await import('../src/rooms.ts');
  assert.equal(cleanName('白痴王', '玩家'), '玩家');
  assert.equal(cleanName('小美', '玩家'), '小美');
});

function threeHumans(m: RoomManager) {
  const { room, player: host } = m.create('Host', 'zh');
  const a = m.join(room.code, 'Amy', 'zh');
  const b = m.join(room.code, 'Ben', 'zh');
  assert.ok(!('error' in a) && !('error' in b));
  m.host(room.code, host.id, { op: 'selectGame', gameId: 'gratitude' });
  return { room, host, a: a.player, b: b.player };
}

test('玩家可以中途退出這一場：留在房間觀戰，遊戲不再等他', () => {
  const { m, view, last } = setup();
  const { room, host, b } = threeHumans(m);
  m.sitOut(room.code, b.id);
  assert.deepEqual(last(b.id), { t: 'error', code: 'not_running' });
  m.host(room.code, host.id, { op: 'start' });
  m.sitOut(room.code, b.id);
  assert.equal(room.players.length, 3);
  assert.equal(view(b.id).players.find((p) => p.id === b.id)!.spectator, true);
  const ids = (room.state as { players: { id: string }[] }).players.map((p) => p.id);
  assert.ok(!ids.includes(b.id));
  m.action(room.code, b.id, 'x1', { type: 'submit', value: '謝謝' });
  assert.deepEqual(last(b.id), { t: 'error', code: 'spectator' });
});

test('主持人可以中途重新開始或結束；重新開始時退出的人回來一起玩', () => {
  const { m, last } = setup();
  const { room, host, a, b } = threeHumans(m);
  m.host(room.code, host.id, { op: 'restart' });
  assert.deepEqual(last(host.id), { t: 'error', code: 'not_running' });
  m.host(room.code, host.id, { op: 'start' });
  const session = room.session;
  m.sitOut(room.code, b.id);
  m.host(room.code, a.id, { op: 'restart' });
  assert.deepEqual(last(a.id), { t: 'error', code: 'host_only' });
  m.host(room.code, host.id, { op: 'restart' });
  assert.equal(room.phase, 'RUNNING');
  assert.equal(room.session, session + 1);
  assert.equal(room.players.find((p) => p.id === b.id)!.spectator, false);
  assert.equal((room.state as { players: unknown[] }).players.length, 3);
  m.host(room.code, host.id, { op: 'end' });
  assert.equal(room.phase, 'RESULTS');
});

test('倒數計時：最長 25 分鐘，時間到自動結束看結果', () => {
  const { m, view, last, runBots, advance } = setup();
  const { room, host } = threeHumans(m);
  m.host(room.code, host.id, { op: 'setTimer', minutes: 26 });
  assert.deepEqual(last(host.id), { t: 'error', code: 'bad_timer' });
  m.host(room.code, host.id, { op: 'setTimer', minutes: 5 });
  assert.deepEqual(view(host.id).timer, { minutes: 5, leftMs: null });
  m.host(room.code, host.id, { op: 'start' });
  assert.equal(view(host.id).timer.leftMs, 300_000);
  m.host(room.code, host.id, { op: 'setTimer', minutes: 10 });
  assert.deepEqual(last(host.id), { t: 'error', code: 'game_running' });
  advance(300_000);
  runBots();
  assert.equal(room.phase, 'RESULTS');
  assert.equal(view(host.id).timer.leftMs, null);
  // 不限時就不排計時器
  m.host(room.code, host.id, { op: 'setTimer', minutes: 0 });
  m.host(room.code, host.id, { op: 'start' });
  runBots();
  assert.equal(room.phase, 'RUNNING');
});

test('簽到：進房就算出席，離開也留紀錄；名單只給主持人', () => {
  const { m, view } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  const a = m.join(room.code, 'Amy', 'zh');
  const b = m.join(room.code, 'Ben', 'zh');
  assert.ok(!('error' in a) && !('error' in b));
  m.host(room.code, host.id, { op: 'addBot' });
  m.leave(room.code, b.player.id);
  const hv = view(host.id).attendance;
  assert.equal(hv.total, 3); // AI 不算
  assert.equal(hv.present, 2);
  assert.equal(hv.list!.find((c) => c.name === 'Ben')!.here, false);
  const av = view(a.player.id).attendance;
  assert.equal(av.list, null);
  assert.equal(av.myNo, 2);
  assert.equal(av.verify.code, null);
});

test('現場驗證：需要時才開；要輸入當下的驗證碼，每分鐘最多試 5 次', () => {
  const { m, view, last, advance } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  const a = m.join(room.code, 'Amy', 'zh');
  assert.ok(!('error' in a));
  assert.equal(view(host.id).attendance.verify.on, false);
  assert.equal(view(a.player.id).attendance.myVerified, true); // 沒開時進房即算
  m.host(room.code, host.id, { op: 'verifyMode', on: true });
  const code = view(host.id).attendance.verify.code!;
  assert.match(code, /^\d{4}$/);
  assert.equal(view(a.player.id).attendance.myVerified, false);
  const wrong = code === '0000' ? '1111' : '0000';
  for (let i = 0; i < 5; i++) m.verify(room.code, a.player.id, wrong);
  assert.deepEqual(last(a.player.id), { t: 'error', code: 'bad_verify_code' });
  m.verify(room.code, a.player.id, code);
  assert.deepEqual(last(a.player.id), { t: 'error', code: 'too_many_tries' });
  advance(61_000);
  const fresh = m.verifyCode(room);
  m.verify(room.code, a.player.id, fresh);
  assert.equal(view(a.player.id).attendance.myVerified, true);
  assert.equal(view(host.id).attendance.verified, 2);
  m.host(room.code, host.id, { op: 'unverify', playerId: a.player.id });
  assert.equal(view(host.id).attendance.verified, 1);
  // 換碼後上一組還能用 30 秒，再舊的就不行
  const old = m.verifyCode(room);
  advance(30_000);
  m.verify(room.code, a.player.id, old);
  assert.equal(view(a.player.id).attendance.myVerified, true);
});

test('電腦抽獎：只抽簽到的真人；可排除主持人、離開的人、已得獎與未驗證的人', () => {
  const { m, view, last } = setup();
  const { room, player: host } = m.create('Host', 'zh');
  const ps = ['A', 'B', 'C', 'D'].map((n) => m.join(room.code, n, 'zh')).map((r) => (assert.ok(!('error' in r)), r.player));
  m.host(room.code, host.id, { op: 'addBot' });
  m.leave(room.code, ps[3].id);
  m.host(room.code, host.id, { op: 'draw', count: 11 });
  assert.deepEqual(last(host.id), { t: 'error', code: 'bad_draw' });
  m.host(room.code, host.id, { op: 'draw', prize: '咖啡券', count: 2 });
  const d1 = view(host.id).draws[0];
  assert.equal(d1.poolSize, 3); // A B C（不含主持人、AI、已離開的 D）
  assert.ok(!d1.pool.includes('Host') && d1.pool.length === 3); // 動畫只跑有資格的名字
  assert.equal(d1.winners.length, 2);
  assert.equal(new Set(d1.winners.map((w) => w.pid)).size, 2);
  m.host(room.code, host.id, { op: 'draw', count: 5 });
  const d2 = view(ps[0].id).draws[1];
  assert.equal(d2.poolSize, 1); // 不重複得獎
  m.host(room.code, host.id, { op: 'draw', count: 1 });
  assert.deepEqual(last(host.id), { t: 'error', code: 'no_one_to_draw' });
  m.host(room.code, host.id, { op: 'draw', count: 10, noRepeat: false, onlyPresent: false, includeHost: true });
  assert.equal(view(host.id).draws[2].poolSize, 5);
  m.host(room.code, host.id, { op: 'verifyMode', on: true });
  m.host(room.code, host.id, { op: 'draw', count: 10, noRepeat: false, includeHost: true });
  assert.deepEqual(view(host.id).draws[3].winners.map((w) => w.name), ['Host']); // 開了現場驗證：只抽已驗證的
});

test('遊戲清單：加入、排序、移除，「下一個」依序換遊戲並開始', () => {
  const { m, view } = setup();
  const { room, player: host } = m.create('Amy', 'zh');
  m.host(room.code, host.id, { op: 'addBot' });
  m.host(room.code, host.id, { op: 'queueAdd', gameId: 'wheel' });
  m.host(room.code, host.id, { op: 'queueAdd', gameId: 'guessNumber' });
  m.host(room.code, host.id, { op: 'queueAdd', gameId: 'wheel' }); // 重複不加
  m.host(room.code, host.id, { op: 'queueAdd', gameId: 'nope' });
  assert.deepEqual(view(host.id).playlist, ['wheel', 'guessNumber']);
  m.host(room.code, host.id, { op: 'queueMove', index: 1, dir: -1 });
  assert.deepEqual(view(host.id).playlist, ['guessNumber', 'wheel']);
  m.host(room.code, host.id, { op: 'next' });
  let v = view(host.id);
  assert.equal(v.gameId, 'guessNumber');
  assert.equal(v.phase, 'RUNNING');
  assert.deepEqual(v.playlist, ['wheel']);
  m.host(room.code, host.id, { op: 'next' }); // 進行中不能換
  assert.equal(view(host.id).gameId, 'guessNumber');
  m.host(room.code, host.id, { op: 'end' });
  m.host(room.code, host.id, { op: 'queueRemove', index: 0 });
  assert.deepEqual(view(host.id).playlist, []);
  m.host(room.code, host.id, { op: 'next' });
  v = view(host.id);
  assert.equal(v.gameId, 'guessNumber');
  assert.equal(v.phase, 'RESULTS');
  // 只有主持人能改清單
  const r = m.join(room.code, 'Ben', 'zh');
  assert.ok(!('error' in r));
  m.host(room.code, r.player.id, { op: 'queueAdd', gameId: 'wheel' });
  assert.deepEqual(view(host.id).playlist, []);
});
