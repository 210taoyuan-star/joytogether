// HTTP + WebSocket 伺服器。開發模式內嵌 Vite，正式模式提供 dist/ 靜態檔。單一埠號。
import http from 'node:http';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { WebSocketServer, type WebSocket } from 'ws';
import { RoomManager, type HostOp, type Outgoing } from './rooms.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const DIST = path.join(ROOT, 'dist');
const DEV = process.argv.includes('--dev');
const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || (DEV ? '127.0.0.1' : '0.0.0.0');

const sockets = new Map<string, WebSocket>();
const manager = new RoomManager({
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

wss.on('connection', (ws: Alive) => {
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
        const { room, player } = manager.create(msg.name, lang);
        bind(room.code, player.id, player.token);
        manager.broadcast(room);
        return;
      }
      case 'join': {
        if (bound) manager.leave(bound.code, bound.playerId);
        const r = manager.join(msg.code, msg.name, lang);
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
