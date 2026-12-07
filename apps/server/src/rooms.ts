// 房間狀態機：LOBBY → RUNNING → RESULTS → (重開為新場次)。伺服器裁決，客戶端只呈現。
import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { GAMES, JOKES, isGameId, moderate } from '../../../packages/game-rules/src/index.ts';
import type { Ctx, GameId, Joke, Lang, PlayerRef, Rng } from '../../../packages/game-rules/src/index.ts';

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
  /** 允許入鏡：true 可以、false 不要、null 還沒回答。 */
  photoOk: boolean | null;
}

export interface Room {
  code: string;
  hostId: string;
  lang: Lang;
  gameId: GameId;
  gameOptions: Record<string, unknown>;
  /** 主持人先挑好的遊戲清單（購物車），按「下一個」依序玩。 */
  playlist: GameId[];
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
  /** 最近一場計分遊戲的名次（結算分享卡用）。 */
  lastResult: LastResult | null;
  /** 主持人設定的每場時間（分鐘，0 = 不限時，最長 MAX_MINUTES）。 */
  minutes: number;
  /** 這一場的結束時間；沒有限時或不在進行中時為 null。 */
  endsAt: number | null;
  /** 主持人最近一次喊「拍大合照」的時間。 */
  photoCall: number | null;
  /** 相簿有變動就加一，客戶端看到就重新讀相簿。 */
  photoRev: number;
  /** 聚會名稱（簽到紀錄用，例如「週五小組」）。 */
  eventName: string;
  /** 簽到：每位真人第一次進房就算出席，離開也保留紀錄。 */
  checkins: Checkin[];
  /** 抽獎紀錄（最新在最後）。 */
  draws: Draw[];
  /** 現場驗證：開啟後要輸入主持人螢幕上每 30 秒換一次的驗證碼才算出席。 */
  verifyOn: boolean;
  verifySecret: Buffer;
  /** 每位玩家最近的驗證嘗試時間（防止亂猜）。 */
  verifyTries: Map<string, number[]>;
}

export interface Checkin {
  pid: string;
  userId: string | null;
  name: string;
  at: number;
  /** 已確認在現場（輸入驗證碼，或沒開現場驗證時進房即算）。 */
  verified: boolean;
}

/** 驗證碼每 30 秒換一次；上一組在換碼後還能用 30 秒，避免剛好換碼時打不進去。 */
export const VERIFY_WINDOW_MS = 30_000;
/** 每位玩家每分鐘最多試幾次驗證碼。 */
export const VERIFY_TRIES_PER_MIN = 5;

export interface Draw {
  no: number;
  prize: string;
  winners: { pid: string; name: string }[];
  poolSize: number;
  /** 動畫要跑的名字：只有這次有資格抽的人（最多 30 個）。 */
  pool: string[];
  at: number;
}

/** 每次最多抽幾位。 */
export const MAX_WINNERS = 10;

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
  photoOk: boolean | null;
}

export interface LastResult {
  gameId: GameId;
  at: number;
  rows: { id: string; name: string; isBot: boolean; score: number; rank: number }[];
}

export interface RoomView {
  code: string;
  you: string;
  hostId: string;
  phase: Phase;
  gameId: GameId;
  gameOptions: Record<string, unknown>;
  /** 接下來要玩的遊戲清單，大家都看得到。 */
  playlist: GameId[];
  capacity: number;
  session: number;
  players: PlayerView[];
  game: unknown;
  board: BoardRow[];
  /** 這一場的名次；只在結算畫面時提供。 */
  lastResult: LastResult | null;
  /** 大廳和結算畫面的小笑話（一次只送一則，題庫留在伺服器）。進行中為 null。 */
  joke: Joke | null;
  /** 倒數計時：minutes = 設定，leftMs = 這一場剩下的毫秒（不限時或未開始為 null）。 */
  timer: { minutes: number; leftMs: number | null };
  photo: { call: number | null; rev: number };
  /** 出席：人數大家都看得到；名單只給主持人。 */
  attendance: {
    eventName: string;
    total: number;
    verified: number;
    present: number;
    list: { pid: string; name: string; at: number; here: boolean; verified: boolean }[] | null;
    myNo: number | null;
    myVerified: boolean;
    /** 現場驗證：on 大家都知道；code 只給主持人。 */
    verify: { on: boolean; code: string | null; leftMs: number | null };
  };
  draws: Draw[];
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
  | { op: 'restart' }
  | { op: 'end' }
  | { op: 'setTimer'; minutes: unknown }
  | { op: 'photoCall' }
  | { op: 'eventName'; name: unknown }
  | { op: 'verifyMode'; on: unknown }
  | { op: 'unverify'; playerId: unknown }
  | { op: 'draw'; prize?: unknown; count?: unknown; onlyPresent?: unknown; noRepeat?: unknown; includeHost?: unknown }
  | { op: 'lobby' }
  | { op: 'queueAdd'; gameId: unknown }
  | { op: 'queueRemove'; index: unknown }
  | { op: 'queueMove'; index: unknown; dir: unknown }
  | { op: 'next' };

/** 遊戲清單最多幾個。 */
export const MAX_PLAYLIST = 10;

export const CAPACITY = 8; // 免費主持方案單場上限，AI 也占座位
export const MAX_BOTS = 4;
/** 每場最長 25 分鐘；主持人可以選的時間。 */
export const MAX_MINUTES = 25;
export const TIMER_CHOICES = [0, 3, 5, 10, 15, 20, 25];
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
  /** 抽獎用亂數（預設用加密等級亂數，公平）；測試可以注入。 */
  drawRng?: Rng;
  /** 有人簽到或聚會名稱改變時通知（存進資料庫）。 */
  onCheckin?: (room: Room, c: Checkin) => void;
  onEventName?: (room: Room) => void;
}

export class RoomManager {
  rooms = new Map<string, Room>();
  send: ManagerOptions['send'];
  rng: Rng;
  now: () => number;
  schedule: NonNullable<ManagerOptions['schedule']>;
  botDelay: () => number;
  botTimers = new Map<string, () => void>();
  clockTimers = new Map<string, () => void>();
  codeTimers = new Map<string, () => void>();
  ent: Entitlements | null;
  drawRng: Rng;
  onCheckin: NonNullable<ManagerOptions['onCheckin']>;
  onEventName: NonNullable<ManagerOptions['onEventName']>;

  constructor(opts: ManagerOptions) {
    this.drawRng = opts.drawRng ?? (() => randomInt(0, 2 ** 32) / 2 ** 32);
    this.onCheckin = opts.onCheckin ?? (() => {});
    this.onEventName = opts.onEventName ?? (() => {});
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
      code, hostId: player.id, lang, gameId: 'commonGround', gameOptions: {}, playlist: [], phase: 'LOBBY',
      players: [player], state: null, session: 0, capacity: CAPACITY, createdAt: t, lastActive: t, recentActionIds: [], board: {}, lastResult: null,
      minutes: 0, endsAt: null, photoCall: null, photoRev: 0, eventName: '', checkins: [], draws: [],
      verifyOn: false, verifySecret: randomBytes(16), verifyTries: new Map(),
    };
    this.rooms.set(code, room);
    this.checkin(room, player);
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
    this.checkin(room, player);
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
        const e = this.begin(room, true);
        if (e) return this.err(playerId, e);
        break;
      }
      case 'restart': {
        // 進行中重新開始同一個遊戲：同一場不再扣免費場次
        if (room.phase !== 'RUNNING') return this.err(playerId, 'not_running');
        const e = this.begin(room, false);
        if (e) return this.err(playerId, e);
        break;
      }
      case 'end': {
        // 提前結束：直接看結果（已得的分數照算）
        if (room.phase !== 'RUNNING') return this.err(playerId, 'not_running');
        this.finish(room);
        break;
      }
      case 'setTimer': {
        if (room.phase === 'RUNNING') return this.err(playerId, 'game_running');
        const m = Number(msg.minutes);
        if (!Number.isInteger(m) || m < 0 || m > MAX_MINUTES) return this.err(playerId, 'bad_timer');
        room.minutes = m;
        break;
      }
      case 'eventName': {
        const raw = typeof msg.name === 'string' ? msg.name : '';
        const name = cleanName(raw.length > 20 ? [...raw].slice(0, 20).join('') : raw, '').slice(0, 40);
        if (raw.trim() && !name) return this.err(playerId, 'blocked_content');
        room.eventName = [...name].slice(0, 20).join('');
        this.onEventName(room);
        break;
      }
      case 'verifyMode': {
        room.verifyOn = msg.on === true;
        // 打開現場驗證：除了主持人，大家都要重新輸入驗證碼
        for (const c of room.checkins) {
          c.verified = !room.verifyOn || c.pid === room.hostId;
          this.onCheckin(room, c);
        }
        this.scheduleCodeTick(room);
        break;
      }
      case 'unverify': {
        const c = room.checkins.find((x) => x.pid === msg.playerId);
        if (!c || c.pid === room.hostId) return this.err(playerId, 'bad_target');
        c.verified = false;
        this.onCheckin(room, c);
        break;
      }
      case 'draw': {
        const r = this.draw(room, msg);
        if (typeof r === 'string') return this.err(playerId, r);
        break;
      }
      case 'photoCall': {
        room.photoCall = this.now();
        break;
      }
      case 'lobby': {
        this.toLobby(room);
        break;
      }
      case 'queueAdd': {
        if (!isGameId(msg.gameId)) return this.err(playerId, 'bad_game');
        if (room.playlist.includes(msg.gameId)) return this.err(playerId, 'already_queued');
        if (room.playlist.length >= MAX_PLAYLIST) return this.err(playerId, 'playlist_full');
        room.playlist.push(msg.gameId);
        break;
      }
      case 'queueRemove': {
        const i = Number(msg.index);
        if (!Number.isInteger(i) || i < 0 || i >= room.playlist.length) return this.err(playerId, 'bad_target');
        room.playlist.splice(i, 1);
        break;
      }
      case 'queueMove': {
        const i = Number(msg.index);
        const j = i + (msg.dir === -1 ? -1 : 1);
        if (!Number.isInteger(i) || i < 0 || j < 0 || j >= room.playlist.length) return this.err(playerId, 'bad_target');
        [room.playlist[i], room.playlist[j]] = [room.playlist[j]!, room.playlist[i]!];
        break;
      }
      case 'next': {
        // 換清單裡的下一個遊戲並直接開始；人數不對就停在大廳讓主持人調整
        if (room.phase === 'RUNNING') return this.err(playerId, 'game_running');
        const id = room.playlist.shift();
        if (!id) return this.err(playerId, 'playlist_empty');
        this.toLobby(room);
        room.gameId = id;
        room.gameOptions = {};
        this.begin(room, true);
        break;
      }
      default:
        return this.err(playerId, 'bad_action');
    }
    this.broadcast(room);
    this.scheduleBots(room);
  }

  toLobby(room: Room): void {
    this.stopClock(room);
    room.phase = 'LOBBY';
    room.state = null;
    for (const p of room.players) p.ad = null;
    for (const p of room.players) p.spectator = false;
  }

  /** 開始（或重新開始）目前選的遊戲。回傳錯誤代碼，成功回傳 null。 */
  begin(room: Room, charge: boolean): string | null {
    const game = GAMES[room.gameId];
    // 需要真人表達的遊戲，AI 玩家這一場改為觀戰；中途退出的人重新開始時一起回來
    const spect = room.players.map((p) => p.spectator);
    for (const p of room.players) p.spectator = !!game.humansOnly && p.isBot;
    const playing = room.players.filter((p) => !p.spectator);
    const fail = playing.length < game.minPlayers ? 'need_players' : playing.length > game.maxPlayers ? 'too_many_players' : null;
    if (fail) {
      room.players.forEach((p, i) => (p.spectator = spect[i]));
      return fail;
    }
    const refs: PlayerRef[] = playing.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot }));
    room.state = game.init(refs, this.ctx(room), room.gameOptions);
    room.phase = 'RUNNING';
    if (charge) this.chargePlays(room, playing);
    room.session += 1;
    room.recentActionIds = [];
    this.startClock(room);
    if (game.isOver(room.state)) this.finish(room);
    return null;
  }

  /** 倒數計時：時間到就結束這一場，直接看結果。 */
  startClock(room: Room): void {
    this.stopClock(room);
    if (room.minutes <= 0) return;
    const ms = room.minutes * 60_000;
    room.endsAt = this.now() + ms;
    const session = room.session;
    const cancel = this.schedule(() => {
      this.clockTimers.delete(room.code);
      if (!this.rooms.has(room.code) || room.phase !== 'RUNNING' || room.session !== session) return;
      this.finish(room);
      this.broadcast(room);
      this.scheduleBots(room);
    }, ms);
    this.clockTimers.set(room.code, cancel);
  }

  stopClock(room: Room): void {
    this.clockTimers.get(room.code)?.();
    this.clockTimers.delete(room.code);
    room.endsAt = null;
  }

  /** 簽到：每位真人第一次進這個房間時記錄一次。 */
  checkin(room: Room, p: Player): void {
    if (p.isBot || room.checkins.some((c) => c.pid === p.id)) return;
    const c: Checkin = { pid: p.id, userId: p.userId, name: p.name, at: this.now(), verified: !room.verifyOn || p.id === room.hostId };
    room.checkins.push(c);
    this.onCheckin(room, c);
  }

  /** 某個時間窗的驗證碼（4 位數），由房間密鑰算出，不用存。 */
  verifyCode(room: Room, t = this.now()): string {
    const win = Math.floor(t / VERIFY_WINDOW_MS);
    const n = createHmac('sha256', room.verifySecret).update(String(win)).digest().readUInt32BE(0) % 10000;
    return String(n).padStart(4, '0');
  }

  /** 玩家輸入主持人螢幕上的驗證碼：對了就算在現場。 */
  verify(code: string, playerId: string, raw: unknown): void {
    const room = this.rooms.get(code);
    const c = room?.checkins.find((x) => x.pid === playerId);
    if (!room || !c) return;
    if (!room.verifyOn || c.verified) return this.broadcast(room);
    const t = this.now();
    const tries = (room.verifyTries.get(playerId) ?? []).filter((x) => x > t - 60_000);
    if (tries.length >= VERIFY_TRIES_PER_MIN) return this.err(playerId, 'too_many_tries');
    tries.push(t);
    room.verifyTries.set(playerId, tries);
    const guess = typeof raw === 'string' ? raw.replace(/\D/g, '') : '';
    if (guess !== this.verifyCode(room, t) && guess !== this.verifyCode(room, t - VERIFY_WINDOW_MS)) return this.err(playerId, 'bad_verify_code');
    c.verified = true;
    this.onCheckin(room, c);
    this.broadcast(room);
  }

  /** 現場驗證開著時，每到換碼時間通知主持人畫面更新。 */
  scheduleCodeTick(room: Room): void {
    this.codeTimers.get(room.code)?.();
    this.codeTimers.delete(room.code);
    if (!room.verifyOn) return;
    const wait = VERIFY_WINDOW_MS - (this.now() % VERIFY_WINDOW_MS) + 50;
    const cancel = this.schedule(() => {
      this.codeTimers.delete(room.code);
      if (!this.rooms.has(room.code) || !room.verifyOn) return;
      this.broadcast(room);
      this.scheduleCodeTick(room);
    }, wait);
    this.codeTimers.set(room.code, cancel);
  }

  /** 目前在場（還在房間而且連線中）的簽到者。 */
  presentIds(room: Room): Set<string> {
    return new Set(room.players.filter((p) => !p.isBot && p.connected).map((p) => p.id));
  }

  /**
   * 電腦抽獎：從簽到名單抽出得獎者。用加密等級亂數、不放回抽樣，結果大家都看得到並留下紀錄。
   * 只做免費參加的抽獎。回傳錯誤代碼或抽獎結果。
   */
  draw(room: Room, msg: { prize?: unknown; count?: unknown; onlyPresent?: unknown; noRepeat?: unknown; includeHost?: unknown }): Draw | string {
    const prize = typeof msg.prize === 'string' ? [...msg.prize.trim()].slice(0, 20).join('') : '';
    if (prize && !moderate(prize).ok) return 'blocked_content';
    const count = Number(msg.count ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > MAX_WINNERS) return 'bad_draw';
    const here = this.presentIds(room);
    const won = new Set(room.draws.flatMap((d) => d.winners.map((w) => w.pid)));
    const pool = room.checkins.filter(
      (c) => (!room.verifyOn || c.verified) && (msg.onlyPresent === false || here.has(c.pid)) && (msg.noRepeat === false || !won.has(c.pid)) && (msg.includeHost === true || c.pid !== room.hostId),
    );
    if (pool.length === 0) return 'no_one_to_draw';
    const picks = pool.slice();
    const n = Math.min(count, picks.length);
    for (let i = 0; i < n; i++) {
      const j = i + Math.floor(this.drawRng() * (picks.length - i));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    const d: Draw = { no: room.draws.length + 1, prize, winners: picks.slice(0, n).map((c) => ({ pid: c.pid, name: c.name })), poolSize: pool.length, pool: pool.slice(0, 30).map((c) => c.name), at: this.now() };
    room.draws.push(d);
    if (room.draws.length > 50) room.draws.shift();
    return d;
  }

  /** 玩家設定自己允不允許入鏡（大合照前會問）。 */
  photoConsent(code: string, playerId: string, ok: unknown): void {
    const room = this.rooms.get(code);
    const p = room?.players.find((x) => x.id === playerId);
    if (!room || !p || typeof ok !== 'boolean') return;
    p.photoOk = ok;
    this.broadcast(room);
  }

  /** 相簿有新照片、審核完成或被移除：通知房間裡的人重新讀相簿。 */
  photosChanged(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    room.photoRev += 1;
    this.broadcast(room);
  }

  /** 玩家中途退出這一場：留在房間觀戰，下一場（或重新開始）再一起玩。 */
  sitOut(code: string, playerId: string): void {
    const room = this.rooms.get(code);
    const p = room?.players.find((x) => x.id === playerId);
    if (!room || !p) return;
    if (room.phase !== 'RUNNING') return this.err(playerId, 'not_running');
    if (p.spectator) return;
    p.spectator = true;
    p.ad = null;
    const game = GAMES[room.gameId];
    if (game.onPlayerLeft) room.state = game.onPlayerLeft(room.state, playerId);
    if (game.isOver(room.state)) this.finish(room);
    this.touch(room);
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
      playlist: room.playlist,
      capacity: room.capacity,
      session: room.session,
      players: room.players.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot, connected: p.isBot || p.connected, spectator: p.spectator, photoOk: p.isBot ? null : p.photoOk })),
      game: room.state === null ? null : game.view(room.state, me && !me.spectator ? playerId : null),
      board: this.boardRows(room),
      lastResult: room.phase === 'RESULTS' ? room.lastResult : null,
      joke: room.phase === 'RUNNING' ? null : JOKES[(room.createdAt + room.session * 7) % JOKES.length],
      photo: { call: room.photoCall, rev: room.photoRev },
      attendance: (() => {
        const here = this.presentIds(room);
        const no = room.checkins.findIndex((c) => c.pid === playerId);
        const isHost = playerId === room.hostId;
        const t = this.now();
        return {
          eventName: room.eventName,
          total: room.checkins.length,
          verified: room.checkins.filter((c) => c.verified).length,
          present: room.checkins.filter((c) => here.has(c.pid)).length,
          list: isHost ? room.checkins.map((c) => ({ pid: c.pid, name: c.name, at: c.at, here: here.has(c.pid), verified: c.verified })) : null,
          myNo: no >= 0 ? no + 1 : null,
          myVerified: no >= 0 && room.checkins[no].verified,
          verify: {
            on: room.verifyOn,
            code: isHost && room.verifyOn ? this.verifyCode(room, t) : null,
            leftMs: isHost && room.verifyOn ? VERIFY_WINDOW_MS - (t % VERIFY_WINDOW_MS) : null,
          },
        };
      })(),
      draws: room.draws,
      timer: { minutes: room.minutes, leftMs: room.phase === 'RUNNING' && room.endsAt !== null ? Math.max(0, room.endsAt - this.now()) : null },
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
    this.clockTimers.get(code)?.();
    this.clockTimers.delete(code);
    this.codeTimers.get(code)?.();
    this.codeTimers.delete(code);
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
    this.stopClock(room);
    room.phase = 'RESULTS';
    const scores = GAMES[room.gameId].scores?.(room.state);
    room.lastResult = null;
    if (!scores) return;
    const entries = Object.entries(scores).filter(([id]) => room.players.some((p) => p.id === id));
    const top = Math.max(0, ...entries.map(([, v]) => v));
    const sorted = entries.slice().sort((a, b) => b[1] - a[1]);
    room.lastResult = {
      gameId: room.gameId,
      at: this.now(),
      rows: sorted.map(([id, score]) => {
        const p = room.players.find((x) => x.id === id)!;
        return { id, name: p.name, isBot: p.isBot, score, rank: sorted.findIndex(([, v]) => v === score) + 1 };
      }),
    };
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
    return { id: randomUUID(), name, isBot, token: randomBytes(18).toString('base64url'), connected: !isBot, disconnectedAt: null, spectator: false, userId: null, ad: null, photoOk: null };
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
