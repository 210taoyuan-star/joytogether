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
  send(playerId: string, msg: Outgoing) {
    const ws = sockets.get(playerId);
    if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  },
});
setInterval(() => manager.sweep(), 30_000).unref();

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

/** 管理者金鑰：環境變數 ADMIN_KEY；沒設定就關閉管理功能。 */
const ADMIN_KEY = process.env.ADMIN_KEY ?? '';
function isAdmin(req: http.IncomingMessage): boolean {
  const got = Buffer.from(String(req.headers['x-admin-key'] ?? ''));
  const want = Buffer.from(ADMIN_KEY);
  return ADMIN_KEY.length >= 16 && got.length === want.length && timingSafeEqual(got, want);
}

async function api(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<void> {
  if (req.method === 'GET' && pathname === '/api/v1/me') return json(res, 200, publicUser(ensureUser(req, res)));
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
let handler: (req: http.IncomingMessage, res: http.ServerResponse) => void = (req, res) => void serveStatic(req, res);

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
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

type Alive = WebSocket & { isAlive?: boolean };

wss.on('connection', (ws: Alive, req: http.IncomingMessage) => {
  // 連線時讀一次身分；沒有 cookie 的連線照樣能玩，只是不計額度
  const userId = store.sessionUser(readCookie(req, COOKIE))?.id ?? null;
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
        if (bound) manager.leave(bound.code, bound.playerId);
        const { room, player } = manager.create(msg.name, lang, userId);
        bind(room.code, player.id, player.token);
        manager.broadcast(room);
        return;
      }
      case 'join': {
        if (bound) manager.leave(bound.code, bound.playerId);
        const r = manager.join(msg.code, msg.name, lang, userId);
        if ('error' in r) return reply({ t: 'error', code: r.error });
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
