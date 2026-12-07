// HTTP + WebSocket 伺服器。開發模式內嵌 Vite，正式模式提供 dist/ 靜態檔。單一埠號。
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { mkdirSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { WebSocketServer, type WebSocket } from 'ws';
import { RoomManager, cleanName, type HostOp, type Outgoing } from './rooms.ts';
import { AD_SECONDS, Store, type User } from './store.ts';
import { timingSafeEqual } from 'node:crypto';
import { readFile as readFileP, writeFile, unlink } from 'node:fs/promises';
import { PHOTO_MAX_BYTES, claudeReviewer, reviewPipeline, stripJpegMeta, type ReviewMode } from './photos.ts';
import { createHash } from 'node:crypto';
import type { Photo } from './store.ts';
import { ConcurrencyLimiter, LIMITS, RateLimiter, clientIp } from './limits.ts';
import { SCENES } from '../../../packages/game-rules/src/scenes.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const DIST = path.join(ROOT, 'dist');
const DEV = process.argv.includes('--dev');
const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || (DEV ? '127.0.0.1' : '0.0.0.0');

// 測試階段資料庫：預設放在使用者家目錄（不要放進 Google Drive 同步資料夾）；部署時用 DB_FILE 指定。
const DB_FILE = process.env.DB_FILE || path.join(os.homedir(), '.joytogether', 'joy.db');
if (DB_FILE !== ':memory:') mkdirSync(path.dirname(DB_FILE), { recursive: true });
const store = new Store(DB_FILE);

const sockets = new Map<string, WebSocket>();
const manager = new RoomManager({
  entitlements: {
    recordPlay: (u, r, n, g) => store.recordPlay(u, r, n, g),
    startAd: (u) => store.startAd(u),
    completeAd: (u, id) => store.completeAd(u, id),
    quota: (u) => store.quota(u),
    adSeconds: AD_SECONDS,
  },
  onCheckin(room, c) {
    const host = room.players.find((p) => p.id === room.hostId);
    store.saveCheckin({ roomKey: `${room.code}:${room.createdAt}`, roomCode: room.code, hostUserId: host?.userId ?? null, eventName: room.eventName, pid: c.pid, userId: c.userId, name: c.name, verified: c.verified, at: c.at });
  },
  onEventName(room) {
    store.setEventName(`${room.code}:${room.createdAt}`, room.eventName);
  },
  send(playerId: string, msg: Outgoing) {
    const ws = sockets.get(playerId);
    if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  },
});
setInterval(() => manager.sweep(), 30_000).unref();

/* ---------- 房間相簿 ---------- */

// 照片檔放在家目錄（不要放進 Google Drive 同步資料夾）；正式上線改用雲端儲存。
const PHOTO_DIR = process.env.PHOTO_DIR || path.join(os.homedir(), '.joytogether', 'photos');
mkdirSync(PHOTO_DIR, { recursive: true });
// AI 審核：PHOTO_AI=claude 才啟用（需要 ANTHROPIC_API_KEY 或 ant auth login）；沒有 AI 時需要 AI 的照片改人工審核
const aiReviewer = process.env.PHOTO_AI === 'claude' ? claudeReviewer() : null;
// 審核模式：初期 ai（每張都給 AI）；後期 rules（規則先判斷，判斷不了才用 AI）
const reviewMode: ReviewMode = process.env.PHOTO_REVIEW === 'rules' ? 'rules' : 'ai';
const photoFile = (id: string) => path.join(PHOTO_DIR, `${id.replace(/[^a-f0-9-]/g, '')}.jpg`);
async function purgePhotos(): Promise<void> {
  for (const id of store.purgePhotos()) await unlink(photoFile(id)).catch(() => {});
}
void purgePhotos();
setInterval(() => void purgePhotos(), 10 * 60_000).unref(); // 每 10 分鐘清一次，過期照片不會多留
console.log(`[photos] 審核：${reviewMode === 'rules' ? '規則 → ' : ''}${aiReviewer ? `AI（${aiReviewer.name}）` : 'AI 未設定'} → 人工${aiReviewer ? '' : '（設定 PHOTO_AI=claude 可啟用 AI）'}`);

/* ---------- HTTP ---------- */

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

async function serveStatic(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://x');
  let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
  if (!file.startsWith(DIST)) {
    res.writeHead(400).end();
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
  } catch {
    file = path.join(DIST, 'index.html'); // SPA fallback
  }
  try {
    const body = await readFile(file);
    const immutable = file.includes(`${path.sep}assets${path.sep}`);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found. Run `npm run build` first.');
  }
}

/* ---------- 帳號 API：/api/v1 ---------- */

const COOKIE = 'joy_sid';

function readCookie(req: http.IncomingMessage, name: string): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function setSession(req: http.IncomingMessage, res: http.ServerResponse, token: string | null): void {
  const secure = req.headers['x-forwarded-proto'] === 'https' || (req.socket as { encrypted?: boolean }).encrypted ? '; Secure' : '';
  const value = token ? `${encodeURIComponent(token)}; Max-Age=${90 * 86400}` : '; Max-Age=0';
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${secure}`);
}

const json = (res: http.ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
};

const publicUser = (u: User) => ({ name: u.name, email: u.email, guest: u.guest, quota: store.quota(u.id) });

// 登入嘗試限速：每個 IP 每分鐘 10 次
const attempts = new Map<string, { n: number; reset: number }>();
function tooMany(ip: string): boolean {
  const t = Date.now();
  const a = attempts.get(ip);
  if (!a || a.reset < t) {
    attempts.set(ip, { n: 1, reset: t + 60_000 });
    return false;
  }
  return ++a.n > 10;
}

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown> | null> {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) return null;
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 8 * 1024) return null;
    chunks.push(c as Buffer);
  }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

/** 目前的身分；沒有就建立一個訪客身分並寫入 cookie。 */
function ensureUser(req: http.IncomingMessage, res: http.ServerResponse): User {
  const u = store.sessionUser(readCookie(req, COOKIE));
  if (u) return u;
  const g = store.createGuest();
  setSession(req, res, g.token);
  return g.user;
}

async function readBody(req: http.IncomingMessage, max: number): Promise<Buffer | null> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) return null;
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks);
}

const photoView = (p: Photo, viewer: string) => ({
  id: p.id, kind: p.kind, status: p.status, uploaderName: p.uploaderName, createdAt: p.createdAt, expiresAt: p.expiresAt, mine: p.uploaderId === viewer,
});

/** 目前在房間裡的真人（有身分的）才能上傳或看這個房間的相簿。 */
function roomForUser(code: string, userId: string) {
  const room = manager.rooms.get(code);
  const player = room?.players.find((p) => !p.isBot && p.userId === userId);
  if (!room || !player) return null;
  const key = `${room.code}:${room.createdAt}`;
  store.addAlbumMembers(key, room.code, room.players.filter((p) => !p.isBot && p.userId).map((p) => p.userId!));
  return { room, player, key };
}

function sendImage(res: http.ServerResponse, buf: Buffer): void {
  res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' }).end(buf);
}

async function photoApi(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<boolean> {
  let m: RegExpMatchArray | null;
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'POST' && (m = pathname.match(/^\/api\/v1\/rooms\/(\d{4,5})\/photos$/))) {
    const origin = req.headers.origin;
    if (!origin || new URL(origin).host !== req.headers.host) return json(res, 403, { code: 'bad_origin' }), true;
    if (req.headers['content-type'] !== 'image/jpeg') return json(res, 400, { code: 'bad_photo' }), true;
    const user = ensureUser(req, res);
    const r = roomForUser(m[1], user.id);
    if (!r) return json(res, 403, { code: 'not_in_room' }), true;
    const raw = await readBody(req, PHOTO_MAX_BYTES);
    const jpeg = raw && stripJpegMeta(raw);
    if (!jpeg) return json(res, 400, { code: 'bad_photo' }), true;
    const kind = url.searchParams.get('kind') === 'group' ? 'group' : 'upload';
    const hash = createHash('sha256').update(jpeg).digest('hex');
    const p = store.addPhoto({ roomKey: r.key, roomCode: r.room.code, uploaderId: user.id, uploaderName: r.player.name, kind, bytes: jpeg.length, hash });
    if ('error' in p) return json(res, 400, { code: p.error }), true;
    await writeFile(photoFile(p.id), jpeg, { mode: 0o600 });
    json(res, 200, photoView(p, user.id));
    manager.photosChanged(r.room.code);
    // 審核在背景進行；結果出來再通知房間
    void reviewPipeline(jpeg, { mode: reviewMode, ai: aiReviewer, knownBlocked: store.isKnownBlocked(hash), record: store.uploaderRecord(user.id) }).then((v) => {
      if (store.getPhoto(p.id)?.status !== 'checking') return;
      store.setPhotoStatus(p.id, v.status, v.reason);
      manager.photosChanged(r.room.code);
    });
    return true;
  }
  if (req.method === 'GET' && (m = pathname.match(/^\/api\/v1\/rooms\/(\d{4,5})\/photos$/))) {
    const user = ensureUser(req, res);
    const r = roomForUser(m[1], user.id);
    if (!r) return json(res, 403, { code: 'not_in_room' }), true;
    return json(res, 200, { roomKey: r.key, items: store.albumPhotos(r.key, user.id).map((p) => photoView(p, user.id)) }), true;
  }
  if (req.method === 'GET' && pathname === '/api/v1/albums') {
    return json(res, 200, { items: store.myAlbums(ensureUser(req, res).id) }), true;
  }
  if (req.method === 'GET' && (m = pathname.match(/^\/api\/v1\/albums\/(\d{4,5}:\d+)\/photos$/))) {
    const user = ensureUser(req, res);
    if (!store.isAlbumMember(m[1], user.id)) return json(res, 404, { code: 'not_found' }), true;
    return json(res, 200, { roomKey: m[1], items: store.albumPhotos(m[1], user.id).map((p) => photoView(p, user.id)) }), true;
  }
  if (req.method === 'GET' && (m = pathname.match(/^\/api\/v1\/photos\/([a-f0-9-]{36})$/))) {
    const user = ensureUser(req, res);
    const p = store.getPhoto(m[1]);
    const mine = p?.uploaderId === user.id;
    const allowed = p && p.expiresAt > Date.now() && ((p.status === 'ok' && store.isAlbumMember(p.roomKey, user.id)) || (mine && p.status !== 'removed'));
    if (!allowed) return json(res, 404, { code: 'not_found' }), true;
    const buf = await readFileP(photoFile(p.id)).catch(() => null);
    if (!buf) return json(res, 404, { code: 'not_found' }), true;
    return sendImage(res, buf), true;
  }
  if (req.method === 'POST' && (m = pathname.match(/^\/api\/v1\/photos\/([a-f0-9-]{36})\/remove$/))) {
    const origin = req.headers.origin;
    if (!origin || new URL(origin).host !== req.headers.host) return json(res, 403, { code: 'bad_origin' }), true;
    const user = ensureUser(req, res);
    const r = store.removePhoto(m[1], user.id);
    if ('error' in r) return json(res, 404, { code: r.error }), true;
    await unlink(photoFile(r.id)).catch(() => {});
    manager.photosChanged(r.roomCode);
    return json(res, 200, { ok: true }), true;
  }
  if (pathname.startsWith('/api/v1/admin/photos')) {
    if (!isAdmin(req)) return json(res, 403, { code: 'admin_only' }), true;
    if (req.method === 'GET' && pathname === '/api/v1/admin/photos') {
      const st = url.searchParams.get('status');
      const ok = ['checking', 'review', 'ok', 'blocked'].includes(st ?? '');
      return json(res, 200, { items: store.photoQueue(ok ? (st as Photo['status']) : null).map((p) => ({ ...photoView(p, ''), reason: p.reason, roomCode: p.roomCode })) }), true;
    }
    if (req.method === 'GET' && (m = pathname.match(/^\/api\/v1\/admin\/photos\/([a-f0-9-]{36})$/))) {
      const buf = await readFileP(photoFile(m[1])).catch(() => null);
      if (!buf) return json(res, 404, { code: 'not_found' }), true;
      return sendImage(res, buf), true;
    }
    if (req.method === 'POST' && pathname === '/api/v1/admin/photos/review') {
      const body = await readJson(req);
      const p = typeof body?.id === 'string' ? store.getPhoto(body.id) : null;
      if (!p || (body!.status !== 'ok' && body!.status !== 'blocked')) return json(res, 400, { code: 'bad_request' }), true;
      store.setPhotoStatus(p.id, body!.status as 'ok' | 'blocked', 'admin');
      if (body!.status === 'blocked') await unlink(photoFile(p.id)).catch(() => {});
      manager.photosChanged(p.roomCode);
      return json(res, 200, { ok: true }), true;
    }
  }
  return false;
}

/** 管理者金鑰：環境變數 ADMIN_KEY；沒設定就關閉管理功能。 */
const ADMIN_KEY = process.env.ADMIN_KEY ?? '';
function isAdmin(req: http.IncomingMessage): boolean {
  const got = Buffer.from(String(req.headers['x-admin-key'] ?? ''));
  const want = Buffer.from(ADMIN_KEY);
  return ADMIN_KEY.length >= 16 && got.length === want.length && timingSafeEqual(got, want);
}

async function api(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<void> {
  if (await photoApi(req, res, pathname)) return;
  if (req.method === 'GET' && pathname === '/api/v1/me') return json(res, 200, publicUser(ensureUser(req, res)));
  if (req.method === 'GET' && pathname === '/api/v1/attendance') return json(res, 200, { items: store.attendanceHistory(ensureUser(req, res).id) });
  if (req.method === 'GET' && pathname.startsWith('/api/v1/attendance/')) {
    const key = decodeURIComponent(pathname.slice('/api/v1/attendance/'.length));
    if (!/^\d{4,5}:\d+$/.test(key)) return json(res, 404, { code: 'not_found' });
    return json(res, 200, { items: store.attendanceList(ensureUser(req, res).id, key) });
  }
  if (req.method === 'GET' && pathname === '/api/v1/suggestions/mine') return json(res, 200, { items: store.mySuggestions(ensureUser(req, res).id) });
  if (req.method === 'GET' && pathname === '/api/v1/admin/suggestions') {
    if (!isAdmin(req)) return json(res, 403, { code: 'admin_only' });
    const status = new URL(req.url ?? '/', 'http://x').searchParams.get('status');
    return json(res, 200, { items: store.listSuggestions(status) });
  }
  if (req.method !== 'POST') return json(res, 405, { code: 'method_not_allowed' });
  // 跨站請求防護：POST 必須來自同一個網站
  const origin = req.headers.origin;
  if (!origin || new URL(origin).host !== req.headers.host) return json(res, 403, { code: 'bad_origin' });
  const body = await readJson(req);
  if (!body) return json(res, 400, { code: 'bad_request' });
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0].trim();
  switch (pathname) {
    case '/api/v1/auth/register': {
      if (tooMany(ip)) return json(res, 429, { code: 'rate_limited' });
      const r = store.register(readCookie(req, COOKIE), body.email, body.password, cleanName(body.name, ''));
      if ('error' in r) return json(res, 400, { code: r.error });
      setSession(req, res, r.token);
      return json(res, 200, publicUser(r.user));
    }
    case '/api/v1/auth/login': {
      if (tooMany(ip)) return json(res, 429, { code: 'rate_limited' });
      const r = store.login(body.email, body.password);
      if ('error' in r) return json(res, 400, { code: r.error });
      store.logout(readCookie(req, COOKIE));
      setSession(req, res, r.token);
      return json(res, 200, publicUser(r.user));
    }
    case '/api/v1/auth/logout': {
      store.logout(readCookie(req, COOKIE));
      const g = store.createGuest();
      setSession(req, res, g.token);
      return json(res, 200, publicUser(g.user));
    }
    case '/api/v1/suggestions': {
      if (tooMany(ip)) return json(res, 429, { code: 'rate_limited' });
      const r = store.addSuggestion(ensureUser(req, res).id, body);
      if ('error' in r) return json(res, r.error === 'too_many_suggestions' ? 429 : 400, { code: r.error });
      return json(res, 200, r);
    }
    case '/api/v1/admin/suggestions/review': {
      if (!isAdmin(req)) return json(res, 403, { code: 'admin_only' });
      const r = store.reviewSuggestion(body.id, body.status, body.note);
      if ('error' in r) return json(res, 400, { code: r.error });
      return json(res, 200, r);
    }
    default:
      return json(res, 404, { code: 'not_found' });
  }
}

const server = http.createServer();
/** robots.txt 與 sitemap.xml：網址用這次請求的主機名稱（或 PUBLIC_URL）組出來。 */
function seoFile(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  const p = (req.url ?? '').split('?')[0];
  if (p !== '/robots.txt' && p !== '/sitemap.xml') return false;
  const proto = req.headers['x-forwarded-proto'] === 'https' || (req.socket as { encrypted?: boolean }).encrypted ? 'https' : 'http';
  const base = (process.env.PUBLIC_URL || `${proto}://${req.headers.host ?? 'localhost'}`).replace(/\/$/, '');
  if (p === '/robots.txt') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`);
    return true;
  }
  const urls = ['/', '/games/', '/scenes/', ...SCENES.map((s) => `/scenes/${s.slug}/`)];
  res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8' });
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  return true;
}

let handler: (req: http.IncomingMessage, res: http.ServerResponse) => void = (req, res) => void (seoFile(req, res) || serveStatic(req, res));

if (DEV) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: path.join(ROOT, 'vite.config.ts'),
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  });
  handler = (req, res) => vite.middlewares(req, res);
}

server.on('request', (req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, rooms: manager.rooms.size }));
    return;
  }
  const pathname = new URL(req.url ?? '/', 'http://x').pathname;
  if (pathname.startsWith('/api/')) {
    api(req, res, pathname).catch(() => json(res, 500, { code: 'server_error' }));
    return;
  }
  handler(req, res);
});

/* ---------- WebSocket ---------- */

const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
const connectLimit = new RateLimiter(LIMITS.connectPerMin, 60_000);
const createLimitMin = new RateLimiter(LIMITS.createPerMin, 60_000);
const createLimitHour = new RateLimiter(LIMITS.createPerHour, 3_600_000);
const badJoinLimit = new RateLimiter(LIMITS.badJoinPerMin, 60_000);
const openConns = new ConcurrencyLimiter(LIMITS.concurrent);
setInterval(() => [connectLimit, createLimitMin, createLimitHour, badJoinLimit].forEach((l) => l.sweep()), 300_000).unref();

server.on('upgrade', (req, socket, head) => {
  if (!req.url?.startsWith('/ws')) {
    if (!DEV) socket.destroy(); // 開發模式交給 Vite HMR
    return;
  }
  // 只接受同網站的連線，避免別的網站冒用使用者的房間連線
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    } catch {
      socket.destroy();
      return;
    }
  }
  const ip = clientIp(req.headers, req.socket.remoteAddress);
  if (!connectLimit.take(ip) || !openConns.acquire(ip)) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
    socket.destroy();
    return;
  }
  socket.once('close', () => openConns.release(ip));
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

type Alive = WebSocket & { isAlive?: boolean };

wss.on('connection', (ws: Alive, req: http.IncomingMessage) => {
  // 連線時讀一次身分；沒有 cookie 的連線照樣能玩，只是不計額度
  const userId = store.sessionUser(readCookie(req, COOKIE))?.id ?? null;
  const ip = clientIp(req.headers, req.socket.remoteAddress);
  let bound: { code: string; playerId: string } | null = null;
  let tokens = 40;
  let refill = Date.now();
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));

  const reply = (msg: Outgoing) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg));

  const bind = (code: string, playerId: string, token: string) => {
    const old = sockets.get(playerId);
    if (old && old !== ws) old.close(4000, 'replaced');
    sockets.set(playerId, ws);
    bound = { code, playerId };
    reply({ t: 'joined', code, playerId, token });
  };

  ws.on('message', (raw) => {
    // 簡單限速：每秒補 4 個，最多 40 個
    const t = Date.now();
    tokens = Math.min(40, tokens + ((t - refill) / 1000) * 4);
    refill = t;
    if (tokens < 1) return reply({ t: 'error', code: 'rate_limited' });
    tokens -= 1;

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(String(raw));
      if (!msg || typeof msg !== 'object') return;
    } catch {
      return reply({ t: 'error', code: 'bad_message' });
    }
    const lang = msg.lang === 'en' ? 'en' : 'zh';

    switch (msg.t) {
      case 'create': {
        if (!createLimitMin.take(ip) || !createLimitHour.take(ip)) return reply({ t: 'error', code: 'rate_limited' });
        if (bound) manager.leave(bound.code, bound.playerId);
        const { room, player } = manager.create(msg.name, lang, userId);
        bind(room.code, player.id, player.token);
        manager.broadcast(room);
        return;
      }
      case 'join': {
        if (bound) manager.leave(bound.code, bound.playerId);
        // 輸錯房號太多次就先擋一分鐘（連對的房號也先不讓進），避免有人一路猜房號
        if (badJoinLimit.blocked(ip)) return reply({ t: 'error', code: 'rate_limited' });
        const r = manager.join(msg.code, msg.name, lang, userId);
        if ('error' in r) {
          if (r.error === 'room_not_found') badJoinLimit.take(ip);
          return reply({ t: 'error', code: r.error });
        }
        bind(r.room.code, r.player.id, r.player.token);
        manager.broadcast(r.room);
        return;
      }
      case 'resume': {
        const r = manager.resume(msg.code, msg.token);
        if (!r) return reply({ t: 'error', code: 'session_expired' });
        bind(r.room.code, r.player.id, r.player.token);
        manager.broadcast(r.room);
        return;
      }
    }

    if (!bound) return reply({ t: 'error', code: 'not_in_room' });
    switch (msg.t) {
      case 'leave': {
        const b = bound;
        bound = null;
        manager.leave(b.code, b.playerId);
        sockets.delete(b.playerId);
        return;
      }
      case 'host':
        return manager.host(bound.code, bound.playerId, msg as unknown as HostOp);
      case 'action':
        return manager.action(bound.code, bound.playerId, msg.id, msg.action);
      case 'verifyCode':
        return manager.verify(bound.code, bound.playerId, msg.code);
      case 'photoConsent':
        return manager.photoConsent(bound.code, bound.playerId, msg.ok);
      case 'sitOut':
        return manager.sitOut(bound.code, bound.playerId);
      case 'adDone':
        return manager.adDone(bound.code, bound.playerId);
      default:
        return reply({ t: 'error', code: 'bad_message' });
    }
  });

  ws.on('close', () => {
    if (bound && sockets.get(bound.playerId) === ws) {
      sockets.delete(bound.playerId);
      manager.disconnect(bound.code, bound.playerId);
    }
  });
});

setInterval(() => {
  for (const ws of wss.clients as Set<Alive>) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000).unref();

server.listen(PORT, HOST, () => {
  console.log(`JoyTogether ${DEV ? 'dev' : 'production'} server on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
});
