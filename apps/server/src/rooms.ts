// 房間狀態機：LOBBY → RUNNING → RESULTS → (重開為新場次)。伺服器裁決，客戶端只呈現。
import { randomBytes, randomUUID } from 'node:crypto';
import { GAMES, isGameId, moderate } from '../../../packages/game-rules/src/index.ts';
import type { Ctx, GameId, Lang, PlayerRef, Rng } from '../../../packages/game-rules/src/index.ts';

export type Phase = 'LOBBY' | 'RUNNING' | 'RESULTS';

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  token: string;
  connected: boolean;
  disconnectedAt: number | null;
  /** Joined while a game was running: watches now, plays from the next game. */
  spectator: boolean;
  /** 會員或訪客身分（用來計算免費額度）；AI 為 null。 */
  userId: string | null;
  /** 這一場需要看的獎勵廣告（測試版位）。 */
  ad: { id: string; since: number } | null;
}

export interface Room {
  code: string;
  hostId: string;
  lang: Lang;
  gameId: GameId;
  gameOptions: Record<string, unknown>;
  phase: Phase;
  players: Player[];
  state: unknown;
  session: number;
  capacity: number;
  createdAt: number;
  lastActive: number;
  recentActionIds: string[];
  /** 本房間累計排行榜：每場計分遊戲結束時加總。AI 另外標示。 */
  board: Record<string, BoardEntry>;
}

export interface BoardEntry {
  name: string;
  isBot: boolean;
  points: number;
  wins: number;
  games: number;
}

export interface BoardRow extends BoardEntry {
  id: string;
  rank: number;
}

export interface PlayerView {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  spectator: boolean;
}

export interface RoomView {
  code: string;
  you: string;
  hostId: string;
  phase: Phase;
  gameId: GameId;
  gameOptions: Record<string, unknown>;
  capacity: number;
  session: number;
  players: PlayerView[];
  game: unknown;
  board: BoardRow[];
  /** 只給本人：這場要不要先看廣告、免費場次還剩幾次。 */
  me: { ad: { seconds: number; since: number } | null; quota: { used: number; free: number; left: number } | null };
}

/** 帳號與額度的外掛點；伺服器接上資料庫，測試可以不接。 */
export interface Entitlements {
  recordPlay(userId: string, roomKey: string, sessionNo: number, gameId: string): 'free' | 'ad';
  startAd(userId: string): string;
  completeAd(userId: string, adId: string): boolean;
  quota(userId: string): { used: number; free: number; left: number };
  adSeconds: number;
}

export type Outgoing =
  | { t: 'joined'; code: string; playerId: string; token: string }
  | { t: 'snapshot'; room: RoomView }
  | { t: 'error'; code: string }
  | { t: 'kicked' }
  | { t: 'left' };

export type HostOp =
  | { op: 'selectGame'; gameId: unknown; options?: unknown }
  | { op: 'addBot' }
  | { op: 'kick'; playerId: unknown }
  | { op: 'start' }
  | { op: 'lobby' };

export const CAPACITY = 8; // 免費主持方案單場上限，AI 也占座位
export const MAX_BOTS = 4;
const HOST_HANDOVER_MS = 60_000;
const ROOM_IDLE_MS = 3 * 60 * 60_000;
const EMPTY_ROOM_MS = 30 * 60_000;
const BOT_NAMES = ['AI 小樂', 'AI 小歡', 'AI 小聚', 'AI 小光'];

export function cleanName(raw: unknown, fallback: string): string {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮]/g, '').trim() : '';
  const name = [...s].slice(0, 12).join('');
  return name && moderate(name).ok ? name : fallback;
}

function cleanOptions(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw).slice(0, 8)) {
    if (typeof v === 'number' || (typeof v === 'string' && v.length <= 32)) out[k] = v;
  }
  return out;
}

export interface ManagerOptions {
  send: (playerId: string, msg: Outgoing) => void;
  rng?: Rng;
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => () => void;
  botDelay?: () => number;
  entitlements?: Entitlements;
}

export class RoomManager {
  rooms = new Map<string, Room>();
  send: ManagerOptions['send'];
  rng: Rng;
  now: () => number;
  schedule: NonNullable<ManagerOptions['schedule']>;
  botDelay: () => number;
  botTimers = new Map<string, () => void>();
  ent: Entitlements | null;

  constructor(opts: ManagerOptions) {
    this.send = opts.send;
    this.rng = opts.rng ?? Math.random;
    this.now = opts.now ?? Date.now;
    this.schedule =
      opts.schedule ??
      ((fn, ms) => {
        const h = setTimeout(fn, ms);
        return () => clearTimeout(h);
      });
    this.botDelay = opts.botDelay ?? (() => 700 + Math.floor(this.rng() * 900));
    this.ent = opts.entitlements ?? null;
  }

  /* ---------- 建房、加入、重連 ---------- */

  create(name: unknown, lang: Lang, userId: string | null = null): { room: Room; player: Player } {
    const code = this.newCode();
    const player = this.newPlayer(cleanName(name, lang === 'en' ? 'Host' : '主持人'), false);
    player.userId = userId;
    const t = this.now();
    const room: Room = {
      code, hostId: player.id, lang, gameId: 'commonGround', gameOptions: {}, phase: 'LOBBY',
      players: [player], state: null, session: 0, capacity: CAPACITY, createdAt: t, lastActive: t, recentActionIds: [], board: {},
    };
    this.rooms.set(code, room);
    return { room, player };
  }

  join(code: unknown, name: unknown, lang: Lang, userId: string | null = null): { room: Room; player: Player } | { error: string } {
    const room = typeof code === 'string' ? this.rooms.get(code.trim()) : undefined;
    if (!room) return { error: 'room_not_found' };
    if (room.players.length >= room.capacity) return { error: 'room_full' };
    let n = cleanName(name, lang === 'en' ? 'Player' : '玩家');
    const taken = new Set(room.players.map((p) => p.name));
    for (let i = 2; taken.has(n); i++) n = `${[...n].slice(0, 10).join('')}${i}`;
    const player = this.newPlayer(n, false);
    player.userId = userId;
    player.spectator = room.phase === 'RUNNING';
    room.players.push(player);
    this.touch(room);
    this.broadcast(room);
    return { room, player };
  }

  resume(code: unknown, token: unknown): { room: Room; player: Player } | null {
    if (typeof code !== 'string' || typeof token !== 'string') return null;
    const room = this.rooms.get(code);
    const player = room?.players.find((p) => !p.isBot && p.token === token);
    if (!room || !player) return null;
    player.connected = true;
    player.disconnectedAt = null;
    this.touch(room);
    this.broadcast(room);
    return { room, player };
  }

  disconnect(code: string, playerId: string): void {
    const room = this.rooms.get(code);
    const p = room?.players.find((x) => x.id === playerId);
    if (!room || !p) return;
    p.connected = false;
    p.disconnectedAt = this.now();
    this.broadcast(room);
  }

  leave(code: string, playerId: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    this.removePlayer(room, playerId);
    this.send(playerId, { t: 'left' });
  }

  /* ---------- 主持人操作 ---------- */

  host(code: string, playerId: string, msg: HostOp): void {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.hostId !== playerId) return this.err(playerId, 'host_only');
    this.touch(room);
    switch (msg.op) {
      case 'selectGame': {
        if (room.phase === 'RUNNING') return this.err(playerId, 'game_running');
        if (!isGameId(msg.gameId)) return this.err(playerId, 'bad_game');
        room.gameId = msg.gameId;
        room.gameOptions = cleanOptions(msg.options);
        room.phase = 'LOBBY';
        room.state = null;
        break;
      }
      case 'addBot': {
        if (room.phase === 'RUNNING') return this.err(playerId, 'game_running');
        const bots = room.players.filter((p) => p.isBot);
        if (bots.length >= MAX_BOTS) return this.err(playerId, 'too_many_bots');
        if (room.players.length >= room.capacity) return this.err(playerId, 'room_full');
        const used = new Set(bots.map((b) => b.name));
        room.players.push(this.newPlayer(BOT_NAMES.find((n) => !used.has(n)) ?? 'AI', true));
        break;
      }
      case 'kick': {
        if (msg.playerId === playerId || typeof msg.playerId !== 'string') return this.err(playerId, 'bad_target');
        const target = room.players.find((p) => p.id === msg.playerId);
        if (!target) return this.err(playerId, 'bad_target');
        if (!target.isBot) this.send(target.id, { t: 'kicked' });
        this.removePlayer(room, target.id);
        return;
      }
      case 'start': {
        if (room.phase === 'RUNNING') return this.err(playerId, 'game_running');
        const game = GAMES[room.gameId];
        // 需要真人表達的遊戲，AI 玩家這一場改為觀戰
        for (const p of room.players) p.spectator = !!game.humansOnly && p.isBot;
        const playing = room.players.filter((p) => !p.spectator);
        if (playing.length < game.minPlayers) return this.err(playerId, 'need_players');
        if (playing.length > game.maxPlayers) return this.err(playerId, 'too_many_players');
        const refs: PlayerRef[] = playing.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot }));
        room.state = game.init(refs, this.ctx(room), room.gameOptions);
        room.phase = 'RUNNING';
        this.chargePlays(room, playing);
        if (game.isOver(room.state)) this.finish(room);
        room.session += 1;
        room.recentActionIds = [];
        break;
      }
      case 'lobby': {
        room.phase = 'LOBBY';
        room.state = null;
        for (const p of room.players) p.ad = null;
        for (const p of room.players) p.spectator = false;
        break;
      }
      default:
        return this.err(playerId, 'bad_action');
    }
    this.broadcast(room);
    this.scheduleBots(room);
  }

  /* ---------- 遊戲動作 ---------- */

  action(code: string, playerId: string, actionId: unknown, action: unknown): void {
    const room = this.rooms.get(code);
    if (!room) return;
    const p = room.players.find((x) => x.id === playerId);
    if (!p) return;
    if (room.phase !== 'RUNNING') return this.err(playerId, 'not_running');
    if (p.spectator) return this.err(playerId, 'spectator');
    if (p.ad) return this.err(playerId, 'ad_required');
    // 同一個動作重送（例如網路重連）只處理一次
    if (typeof actionId === 'string' && actionId.length <= 64) {
      if (room.recentActionIds.includes(actionId)) return;
      room.recentActionIds.push(actionId);
      if (room.recentActionIds.length > 300) room.recentActionIds.shift();
    }
    this.apply(room, playerId, action);
  }

  apply(room: Room, playerId: string, action: unknown): boolean {
    const game = GAMES[room.gameId];
    const res = game.act(room.state, playerId, action, this.ctx(room), playerId === room.hostId);
    if (!res.ok) {
      this.err(playerId, res.error);
      return false;
    }
    room.state = res.state;
    if (game.isOver(room.state)) this.finish(room);
    this.touch(room);
    this.broadcast(room);
    this.scheduleBots(room);
    return true;
  }

  /* ---------- AI 玩家：一次只排一個動作，觸發時再判斷 ---------- */

  scheduleBots(room: Room): void {
    this.botTimers.get(room.code)?.();
    this.botTimers.delete(room.code);
    if (room.phase !== 'RUNNING' || !this.nextBotMove(room)) return;
    const session = room.session;
    const cancel = this.schedule(() => {
      this.botTimers.delete(room.code);
      if (!this.rooms.has(room.code) || room.phase !== 'RUNNING' || room.session !== session) return;
      const move = this.nextBotMove(room);
      if (move) this.apply(room, move.botId, move.action);
    }, this.botDelay());
    this.botTimers.set(room.code, cancel);
  }

  nextBotMove(room: Room): { botId: string; action: unknown } | null {
    const game = GAMES[room.gameId];
    if (!game.botAction) return null;
    for (const b of room.players) {
      if (!b.isBot || b.spectator) continue;
      const action = game.botAction(room.state, b.id, this.ctx(room));
      if (action) return { botId: b.id, action };
    }
    return null;
  }

  /* ---------- 檢視與清理 ---------- */

  viewFor(room: Room, playerId: string): RoomView {
    const me = room.players.find((p) => p.id === playerId);
    const game = GAMES[room.gameId];
    return {
      code: room.code,
      you: playerId,
      hostId: room.hostId,
      phase: room.phase,
      gameId: room.gameId,
      gameOptions: room.gameOptions,
      capacity: room.capacity,
      session: room.session,
      players: room.players.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot, connected: p.isBot || p.connected, spectator: p.spectator })),
      game: room.state === null ? null : game.view(room.state, me && !me.spectator ? playerId : null),
      board: this.boardRows(room),
      me: {
        ad: me?.ad && this.ent ? { seconds: this.ent.adSeconds, since: me.ad.since } : null,
        quota: me?.userId && this.ent ? this.ent.quota(me.userId) : null,
      },
    };
  }

  broadcast(room: Room): void {
    for (const p of room.players) {
      if (!p.isBot && p.connected) this.send(p.id, { t: 'snapshot', room: this.viewFor(room, p.id) });
    }
  }

  /** Called periodically: hand over host after a long disconnect, delete idle rooms. */
  sweep(): void {
    const t = this.now();
    for (const room of [...this.rooms.values()]) {
      const humans = room.players.filter((p) => !p.isBot);
      const online = humans.filter((p) => p.connected);
      const lastSeen = Math.max(room.lastActive, ...humans.map((p) => p.disconnectedAt ?? t));
      if (t - room.lastActive > ROOM_IDLE_MS || (online.length === 0 && t - lastSeen > EMPTY_ROOM_MS)) {
        this.deleteRoom(room.code);
        continue;
      }
      const host = room.players.find((p) => p.id === room.hostId);
      if (host && !host.connected && host.disconnectedAt !== null && t - host.disconnectedAt > HOST_HANDOVER_MS && online.length > 0) {
        room.hostId = online[0].id;
        this.broadcast(room);
      }
    }
  }

  deleteRoom(code: string): void {
    this.botTimers.get(code)?.();
    this.botTimers.delete(code);
    this.rooms.delete(code);
  }

  /* ---------- 內部 ---------- */

  removePlayer(room: Room, playerId: string): void {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx < 0) return;
    room.players.splice(idx, 1);
    const game = GAMES[room.gameId];
    if (room.state !== null && game.onPlayerLeft) {
      room.state = game.onPlayerLeft(room.state, playerId);
      if (room.phase === 'RUNNING' && game.isOver(room.state)) this.finish(room);
    }
    const humans = room.players.filter((p) => !p.isBot);
    if (humans.length === 0) return this.deleteRoom(room.code);
    if (room.hostId === playerId) room.hostId = (humans.find((p) => p.connected) ?? humans[0]).id;
    this.touch(room);
    this.broadcast(room);
    this.scheduleBots(room);
  }

  /**
   * 遊戲真正開始時記錄每位真人的這一場：前三場免費，之後要先看獎勵廣告。
   * 同一場只記一次，重連或重送不會重複扣；觀戰者不扣。
   */
  chargePlays(room: Room, playing: Player[]): void {
    for (const p of room.players) p.ad = null;
    if (!this.ent) return;
    const sessionNo = room.session + 1; // start 之後才會遞增，這裡先用下一場的編號
    for (const p of playing) {
      if (p.isBot || !p.userId) continue;
      if (this.ent.recordPlay(p.userId, `${room.code}:${room.createdAt}`, sessionNo, room.gameId) === 'ad') {
        p.ad = { id: this.ent.startAd(p.userId), since: this.now() };
      }
    }
  }

  /** 玩家看完測試廣告；伺服器確認秒數足夠才解除。 */
  adDone(code: string, playerId: string): void {
    const room = this.rooms.get(code);
    const p = room?.players.find((x) => x.id === playerId);
    if (!room || !p?.ad || !p.userId || !this.ent) return;
    if (!this.ent.completeAd(p.userId, p.ad.id)) return this.err(playerId, 'ad_not_finished');
    p.ad = null;
    this.broadcast(room);
  }

  /** 遊戲結束：進入結果畫面，並把本場分數加進房間排行榜（每場只加一次）。 */
  finish(room: Room): void {
    if (room.phase !== 'RUNNING') return;
    room.phase = 'RESULTS';
    const scores = GAMES[room.gameId].scores?.(room.state);
    if (!scores) return;
    const entries = Object.entries(scores).filter(([id]) => room.players.some((p) => p.id === id));
    const top = Math.max(0, ...entries.map(([, v]) => v));
    for (const [id, pts] of entries) {
      const p = room.players.find((x) => x.id === id)!;
      const e = (room.board[id] ??= { name: p.name, isBot: p.isBot, points: 0, wins: 0, games: 0 });
      e.name = p.name;
      e.points += pts;
      e.games += 1;
      if (top > 0 && pts === top) e.wins += 1;
    }
  }

  boardRows(room: Room): BoardRow[] {
    const rows = Object.entries(room.board)
      .map(([id, e]) => ({ id, ...e }))
      .sort((a, b) => b.points - a.points || b.wins - a.wins);
    return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.points === r.points && x.wins === r.wins) + 1 }));
  }

  ctx(room: Room): Ctx {
    return { rng: this.rng, now: this.now(), lang: room.lang };
  }

  touch(room: Room): void {
    room.lastActive = this.now();
  }

  err(playerId: string, code: string): void {
    this.send(playerId, { t: 'error', code });
  }

  newPlayer(name: string, isBot: boolean): Player {
    return { id: randomUUID(), name, isBot, token: randomBytes(18).toString('base64url'), connected: !isBot, disconnectedAt: null, spectator: false, userId: null, ad: null };
  }

  newCode(): string {
    for (let i = 0; i < 100; i++) {
      const digits = i < 50 ? 4 : 5;
      const code = String(Math.floor(10 ** (digits - 1) + this.rng() * 9 * 10 ** (digits - 1)));
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('no free room code');
  }
}
