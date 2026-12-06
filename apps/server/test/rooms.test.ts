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
