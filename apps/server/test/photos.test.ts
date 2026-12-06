import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.ts';
import { PHOTO_DAYS, TRUST_APPROVED, reviewPipeline, stripJpegMeta, type PhotoReviewer } from '../src/photos.ts';

const seg = (marker: number, body: Buffer) => {
  const len = Buffer.alloc(2);
  len.writeUInt16BE(body.length + 2);
  return Buffer.concat([Buffer.from([0xff, marker]), len, body]);
};
const fakeJpeg = () =>
  Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from('JFIF\0')),
    seg(0xe1, Buffer.from('Exif\0\0GPS 25.03N 121.56E')),
    seg(0xfe, Buffer.from('comment')),
    seg(0xdb, Buffer.alloc(65, 1)),
    seg(0xda, Buffer.from([1, 2, 3])),
    Buffer.from([9, 9, 9, 9]),
    Buffer.from([0xff, 0xd9]),
  ]);

test('照片：只收 JPEG，並清掉 EXIF 定位與註解', () => {
  assert.equal(stripJpegMeta(Buffer.from('not an image')), null);
  const out = stripJpegMeta(fakeJpeg())!;
  assert.ok(out);
  assert.ok(!out.includes(Buffer.from('GPS')));
  assert.ok(!out.includes(Buffer.from('comment')));
  assert.ok(out.includes(Buffer.from('JFIF')));
  assert.deepEqual([...out.subarray(-2)], [0xff, 0xd9]);
});

const ai = (status: 'ok' | 'blocked' | 'review'): PhotoReviewer & { calls: number } => {
  const r = { name: 'fake', calls: 0, review: async () => (r.calls++, { status, reason: 'x' }) };
  return r;
};

test('審核流程：初期每張都給 AI；後期規則先判斷，判斷不了才用 AI；沒 AI 就人工', async () => {
  const jpg = fakeJpeg();
  const trusted = { approved: TRUST_APPROVED, strikes: 0 };
  const a = ai('ok');
  assert.equal((await reviewPipeline(jpg, { mode: 'ai', ai: a, knownBlocked: false, record: trusted })).status, 'ok');
  assert.equal(a.calls, 1); // 初期：可信的人也照樣給 AI 審
  const b = ai('ok');
  assert.deepEqual(await reviewPipeline(jpg, { mode: 'rules', ai: b, knownBlocked: false, record: trusted }), { status: 'ok', reason: 'rule:trusted_uploader' });
  assert.equal(b.calls, 0); // 後期：規則放行，不花 AI
  assert.equal((await reviewPipeline(jpg, { mode: 'rules', ai: b, knownBlocked: false, record: { approved: 3, strikes: 0 } })).status, 'ok');
  assert.equal(b.calls, 1); // 規則決定不了 → AI
  assert.equal((await reviewPipeline(jpg, { mode: 'rules', ai: b, knownBlocked: false, record: { approved: 50, strikes: 1 } })).status, 'ok');
  assert.equal(b.calls, 2); // 被擋過的人不能走可信放行
  assert.deepEqual(await reviewPipeline(jpg, { mode: 'ai', ai: b, knownBlocked: true, record: trusted }), { status: 'blocked', reason: 'rule:known_blocked' });
  assert.equal((await reviewPipeline(jpg, { mode: 'ai', ai: ai('review'), knownBlocked: false, record: trusted })).status, 'review'); // AI 不確定 → 人工
  assert.equal((await reviewPipeline(jpg, { mode: 'rules', ai: null, knownBlocked: false, record: { approved: 0, strikes: 0 } })).status, 'review'); // 沒 AI → 人工
});

function setup() {
  let now = 1_000_000;
  const s = new Store(':memory:', () => now);
  const [a, b, c] = [s.createGuest().user.id, s.createGuest().user.id, s.createGuest().user.id];
  return { s, a, b, c, advance: (ms: number) => (now += ms) };
}
const add = (s: Store, uploaderId: string, hash = 'h1') =>
  s.addPhoto({ roomKey: '1234:1', roomCode: '1234', uploaderId, uploaderName: 'Amy', kind: 'group', bytes: 10, hash }) as { id: string };

test('相簿：通過審核前只有上傳者看得到；房間成員才看得到；最多保存 1 天', () => {
  assert.equal(PHOTO_DAYS, 1);
  const { s, a, b, c, advance } = setup();
  s.addAlbumMembers('1234:1', '1234', [a, b]);
  const p = add(s, a);
  assert.equal(s.albumPhotos('1234:1', a).length, 1);
  assert.equal(s.albumPhotos('1234:1', b).length, 0);
  s.setPhotoStatus(p.id, 'ok', 'ai:ok');
  assert.equal(s.albumPhotos('1234:1', b).length, 1);
  assert.equal(s.isAlbumMember('1234:1', c), false);
  assert.equal(s.myAlbums(b)[0].count, 1);
  assert.equal(s.myAlbums(c).length, 0);
  advance(86_400_000 - 1);
  assert.deepEqual(s.purgePhotos(), []);
  advance(1);
  assert.deepEqual(s.purgePhotos(), [p.id]);
  assert.equal(s.albumPhotos('1234:1', a).length, 0);
});

test('相簿：照片裡的人可以要求移除；外人不行；被擋的照片再上傳會被認出', () => {
  const { s, a, b, c } = setup();
  s.addAlbumMembers('1234:1', '1234', [a, b]);
  const p = add(s, a);
  s.setPhotoStatus(p.id, 'ok', null);
  assert.deepEqual(s.removePhoto(p.id, c), { error: 'not_found' });
  const r = s.removePhoto(p.id, b);
  assert.ok(!('error' in r) && r.status === 'removed');
  const bad = add(s, c, 'badhash');
  assert.equal(s.isKnownBlocked('badhash'), false);
  s.setPhotoStatus(bad.id, 'blocked', 'ai:violence');
  assert.equal(s.isKnownBlocked('badhash'), true);
  assert.deepEqual(s.uploaderRecord(c), { approved: 0, strikes: 1 });
});
