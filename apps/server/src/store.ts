// 資料層（區塊 B 第一步）：帳號、登入工作階段、玩家免費額度、獎勵廣告紀錄。
// 測試階段用 Node 內建 SQLite；介面集中在 Store 類別，正式環境換 PostgreSQL 時只改這一層。
import { DatabaseSync } from 'node:sqlite';
import { SUGGEST_PER_DAY, SUGGEST_STATUSES, screenSuggestion, type SuggestKind, type SuggestStatus } from './suggestions.ts';
import { PHOTO_DAYS, PHOTOS_PER_ROOM, STRIKE_DAYS } from './photos.ts';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

/** 一般玩家前三次實際開始的遊戲免費且免廣告；第四次起看獎勵廣告。 */
export const FREE_PLAYS = 3;
/** 測試用廣告版位的最短觀看秒數。 */
export const AD_SECONDS = 5;
const SESSION_DAYS = 90;

export interface User {
  id: string;
  name: string;
  email: string | null;
  guest: boolean;
}

export type Entitlement = 'free' | 'ad';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  pass TEXT,
  guest INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS play_sessions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_key TEXT NOT NULL,
  session_no INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  entitlement TEXT NOT NULL CHECK (entitlement IN ('free','ad')),
  started_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, room_key, session_no)
);
CREATE TABLE IF NOT EXISTS ad_views (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_play_user ON play_sessions(user_id);
CREATE TABLE IF NOT EXISTS suggestions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  players TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  flags TEXT NOT NULL DEFAULT '',
  dup_of TEXT,
  note TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_suggest_user ON suggestions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_suggest_status ON suggestions(status, created_at);
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  room_key TEXT NOT NULL,
  room_code TEXT NOT NULL,
  uploader_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  uploader_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('group','upload')),
  status TEXT NOT NULL CHECK (status IN ('checking','review','ok','blocked','removed')),
  reason TEXT,
  bytes INTEGER NOT NULL,
  hash TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_photos_room ON photos(room_key, created_at);
CREATE INDEX IF NOT EXISTS idx_photos_status ON photos(status, created_at);
CREATE TABLE IF NOT EXISTS attendance (
  room_key TEXT NOT NULL,
  pid TEXT NOT NULL,
  room_code TEXT NOT NULL,
  host_user_id TEXT,
  event_name TEXT NOT NULL DEFAULT '',
  user_id TEXT,
  name TEXT NOT NULL,
  verified INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (room_key, pid)
);
CREATE INDEX IF NOT EXISTS idx_attendance_host ON attendance(host_user_id, at);
CREATE TABLE IF NOT EXISTS photo_blocks (
  hash TEXT NOT NULL,
  user_id TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_photo_blocks_hash ON photo_blocks(hash);
CREATE INDEX IF NOT EXISTS idx_photo_blocks_user ON photo_blocks(user_id, at);
CREATE TABLE IF NOT EXISTS album_members (
  room_key TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_code TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (room_key, user_id)
);
`;

export type PhotoStatus = 'checking' | 'review' | 'ok' | 'blocked' | 'removed';
export interface Photo {
  id: string;
  roomKey: string;
  roomCode: string;
  uploaderId: string;
  uploaderName: string;
  kind: 'group' | 'upload';
  status: PhotoStatus;
  reason: string | null;
  createdAt: number;
  expiresAt: number;
}

export interface Suggestion {
  id: string;
  kind: SuggestKind;
  title: string;
  body: string;
  players: string;
  category: string;
  status: SuggestStatus;
  flags: string[];
  dupOf: string | null;
  note: string | null;
  createdAt: number;
  reviewedAt: number | null;
  /** 管理者清單用：有幾則重複的建議指向這一則。 */
  alsoAsked?: number;
}

const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 32).toString('hex')}`;
}

function checkPassword(pw: string, stored: string | null): boolean {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const got = scryptSync(pw, Buffer.from(salt, 'hex'), 32);
  const want = Buffer.from(hash, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

export function cleanEmail(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const e = v.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

export function cleanPassword(v: unknown): string | null {
  return typeof v === 'string' && v.length >= 8 && v.length <= 128 ? v : null;
}

export class Store {
  db: DatabaseSync;
  now: () => number;

  constructor(file = ':memory:', now: () => number = Date.now) {
    this.db = new DatabaseSync(file);
    this.now = now;
    this.db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA);
  }

  private row(id: string): User | null {
    const r = this.db.prepare('SELECT id, name, email, guest FROM users WHERE id = ?').get(id) as
      | { id: string; name: string; email: string | null; guest: number }
      | undefined;
    return r ? { id: r.id, name: r.name, email: r.email, guest: r.guest === 1 } : null;
  }

  private newSession(userId: string): string {
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(hashToken(token), userId, this.now() + SESSION_DAYS * 86_400_000);
    return token;
  }

  /* ---------- 帳號 ---------- */

  /** 第一次打開網站就有一個訪客身分，額度從這裡開始算；註冊時沿用同一筆資料。 */
  createGuest(): { user: User; token: string } {
    const id = randomUUID();
    this.db.prepare('INSERT INTO users (id, name, guest, created_at) VALUES (?, ?, 1, ?)').run(id, '', this.now());
    return { user: this.row(id)!, token: this.newSession(id) };
  }

  sessionUser(token: string | undefined | null): User | null {
    if (!token) return null;
    const r = this.db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(hashToken(token)) as { user_id: string; expires_at: number } | undefined;
    if (!r || r.expires_at < this.now()) return null;
    return this.row(r.user_id);
  }

  register(currentToken: string | null, emailRaw: unknown, passwordRaw: unknown, name: string): { user: User; token: string } | { error: string } {
    const email = cleanEmail(emailRaw);
    const password = cleanPassword(passwordRaw);
    if (!email) return { error: 'bad_email' };
    if (!password) return { error: 'weak_password' };
    if (this.db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return { error: 'email_taken' };
    const cur = this.sessionUser(currentToken);
    let id: string;
    if (cur?.guest) {
      // 訪客升級成會員：保留已用掉的免費場次，避免登出再註冊重複領額度
      id = cur.id;
      this.db.prepare('UPDATE users SET email = ?, pass = ?, name = ?, guest = 0 WHERE id = ?').run(email, hashPassword(password), name, id);
      this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    } else {
      id = randomUUID();
      this.db.prepare('INSERT INTO users (id, name, email, pass, guest, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(id, name, email, hashPassword(password), this.now());
    }
    return { user: this.row(id)!, token: this.newSession(id) };
  }

  login(emailRaw: unknown, passwordRaw: unknown): { user: User; token: string } | { error: string } {
    const email = cleanEmail(emailRaw);
    const r = email ? (this.db.prepare('SELECT id, pass FROM users WHERE email = ?').get(email) as { id: string; pass: string } | undefined) : undefined;
    // 帳號不存在也跑一次雜湊，避免用回應時間猜出哪些 email 有註冊
    const ok = checkPassword(typeof passwordRaw === 'string' ? passwordRaw : '', r?.pass ?? '00:00');
    if (!r || !ok) return { error: 'bad_login' };
    return { user: this.row(r.id)!, token: this.newSession(r.id) };
  }

  logout(token: string | null): void {
    if (token) this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }

  rename(userId: string, name: string): void {
    this.db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, userId);
  }

  /* ---------- 免費額度 ---------- */

  usedPlays(userId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM play_sessions WHERE user_id = ?').get(userId) as { n: number }).n;
  }

  /**
   * 遊戲真正開始時呼叫，每位玩家每一場只記一次（重連、重送不重複扣）。
   * 回傳這一場是免費或要看廣告。
   */
  recordPlay(userId: string, roomKey: string, sessionNo: number, gameId: string): Entitlement {
    const existing = this.db.prepare('SELECT entitlement FROM play_sessions WHERE user_id = ? AND room_key = ? AND session_no = ?').get(userId, roomKey, sessionNo) as
      | { entitlement: Entitlement }
      | undefined;
    if (existing) return existing.entitlement;
    const ent: Entitlement = this.usedPlays(userId) < FREE_PLAYS ? 'free' : 'ad';
    this.db.prepare('INSERT INTO play_sessions (user_id, room_key, session_no, game_id, entitlement, started_at) VALUES (?, ?, ?, ?, ?, ?)').run(userId, roomKey, sessionNo, gameId, ent, this.now());
    return ent;
  }

  quota(userId: string): { used: number; free: number; left: number } {
    const used = this.usedPlays(userId);
    return { used, free: FREE_PLAYS, left: Math.max(0, FREE_PLAYS - used) };
  }

  /* ---------- 獎勵廣告（測試版位） ---------- */

  startAd(userId: string): string {
    const id = randomUUID();
    this.db.prepare('INSERT INTO ad_views (id, user_id, started_at) VALUES (?, ?, ?)').run(id, userId, this.now());
    return id;
  }

  /** 看滿秒數才算完成；同一筆只能完成一次。 */
  completeAd(userId: string, adId: string): boolean {
    const r = this.db.prepare('SELECT started_at, completed_at FROM ad_views WHERE id = ? AND user_id = ?').get(adId, userId) as { started_at: number; completed_at: number | null } | undefined;
    if (!r || r.completed_at !== null || this.now() - r.started_at < AD_SECONDS * 1000) return false;
    this.db.prepare('UPDATE ad_views SET completed_at = ? WHERE id = ?').run(this.now(), adId);
    return true;
  }

  /* ---------- 建議表單 ---------- */

  private suggestion(r: Record<string, unknown>): Suggestion {
    return {
      id: r.id as string, kind: r.kind as SuggestKind, title: r.title as string, body: r.body as string,
      players: r.players as string, category: r.category as string, status: r.status as SuggestStatus,
      flags: (r.flags as string) ? (r.flags as string).split(',') : [], dupOf: (r.dup_of as string | null) ?? null,
      note: (r.note as string | null) ?? null, createdAt: r.created_at as number, reviewedAt: (r.reviewed_at as number | null) ?? null,
    };
  }

  /** 送出建議：先自動篩選，通過才存；回傳存下來的那一筆（狀態可能是待審或重複）。 */
  addSuggestion(userId: string, raw: Record<string, unknown>): Suggestion | { error: string } {
    const since = this.now() - 86_400_000;
    const n = (this.db.prepare('SELECT COUNT(*) AS n FROM suggestions WHERE user_id = ? AND created_at > ?').get(userId, since) as { n: number }).n;
    if (n >= SUGGEST_PER_DAY) return { error: 'too_many_suggestions' };
    const existing = this.db.prepare("SELECT id, title FROM suggestions WHERE status IN ('pending','approved','done')").all() as { id: string; title: string }[];
    const r = screenSuggestion(raw, existing);
    if (!r.ok) return { error: r.error };
    const id = randomUUID();
    this.db
      .prepare('INSERT INTO suggestions (id, user_id, kind, title, body, players, category, status, flags, dup_of, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, userId, r.input.kind, r.input.title, r.input.body, r.input.players, r.input.category, r.status, r.flags.join(','), r.dupOf, r.note, this.now());
    return this.getSuggestion(id)!;
  }

  getSuggestion(id: string): Suggestion | null {
    const r = this.db.prepare('SELECT * FROM suggestions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? this.suggestion(r) : null;
  }

  mySuggestions(userId: string): Suggestion[] {
    return (this.db.prepare('SELECT * FROM suggestions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(userId) as Record<string, unknown>[]).map((r) => this.suggestion(r));
  }

  /** 管理者清單：可依狀態篩選；附上「幾人也建議」。 */
  listSuggestions(status: string | null): Suggestion[] {
    const rows = (status && SUGGEST_STATUSES.includes(status as SuggestStatus)
      ? this.db.prepare('SELECT * FROM suggestions WHERE status = ? ORDER BY created_at DESC LIMIT 200').all(status)
      : this.db.prepare('SELECT * FROM suggestions ORDER BY created_at DESC LIMIT 200').all()) as Record<string, unknown>[];
    const dup = this.db.prepare('SELECT COUNT(*) AS n FROM suggestions WHERE dup_of = ?');
    return rows.map((r) => ({ ...this.suggestion(r), alsoAsked: (dup.get(r.id as string) as { n: number }).n }));
  }

  /** 管理者審核：收錄、退回、已上線，可附一句說明給建議者。 */
  reviewSuggestion(id: unknown, status: unknown, note: unknown): Suggestion | { error: string } {
    if (typeof id !== 'string' || !SUGGEST_STATUSES.includes(status as SuggestStatus) || status === 'duplicate') return { error: 'bad_request' };
    const text = typeof note === 'string' ? [...note.trim()].slice(0, 200).join('') : '';
    const cur = this.getSuggestion(id);
    if (!cur) return { error: 'not_found' };
    this.db.prepare('UPDATE suggestions SET status = ?, note = ?, reviewed_at = ? WHERE id = ?').run(status as string, text || cur.note, this.now(), id);
    return this.getSuggestion(id)!;
  }

  /* ---------- 房間相簿 ---------- */

  private photo(r: Record<string, unknown>): Photo {
    return {
      id: r.id as string, roomKey: r.room_key as string, roomCode: r.room_code as string, uploaderId: r.uploader_id as string,
      uploaderName: r.uploader_name as string, kind: r.kind as Photo['kind'], status: r.status as PhotoStatus,
      reason: (r.reason as string | null) ?? null, createdAt: r.created_at as number, expiresAt: r.expires_at as number,
    };
  }

  /** 記錄誰可以看這個房間的相簿（在房間裡的真人）；照片保存期間（最多 1 天）還能從「我的相簿」打開。 */
  addAlbumMembers(roomKey: string, roomCode: string, userIds: string[]): void {
    const st = this.db.prepare('INSERT OR IGNORE INTO album_members (room_key, user_id, room_code, joined_at) VALUES (?, ?, ?, ?)');
    for (const u of userIds) st.run(roomKey, u, roomCode, this.now());
  }

  isAlbumMember(roomKey: string, userId: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM album_members WHERE room_key = ? AND user_id = ?').get(roomKey, userId);
  }

  addPhoto(p: { roomKey: string; roomCode: string; uploaderId: string; uploaderName: string; kind: Photo['kind']; bytes: number; hash?: string }): Photo | { error: string } {
    const n = (this.db.prepare("SELECT COUNT(*) AS n FROM photos WHERE room_key = ? AND status != 'removed'").get(p.roomKey) as { n: number }).n;
    if (n >= PHOTOS_PER_ROOM) return { error: 'album_full' };
    const id = randomUUID();
    const t = this.now();
    this.db
      .prepare("INSERT INTO photos (id, room_key, room_code, uploader_id, uploader_name, kind, status, bytes, hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, 'checking', ?, ?, ?, ?)")
      .run(id, p.roomKey, p.roomCode, p.uploaderId, p.uploaderName, p.kind, p.bytes, p.hash ?? '', t, t + PHOTO_DAYS * 86_400_000);
    return this.getPhoto(id)!;
  }

  getPhoto(id: string): Photo | null {
    const r = this.db.prepare('SELECT * FROM photos WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? this.photo(r) : null;
  }

  setPhotoStatus(id: string, status: PhotoStatus, reason: string | null): void {
    this.db.prepare('UPDATE photos SET status = ?, reason = COALESCE(?, reason) WHERE id = ?').run(status, reason, id);
    if (status === 'blocked') {
      // 記住被擋的照片與上傳者：同一張再上傳會被規則直接擋下，上傳者 30 天內不能走「可信放行」
      const r = this.db.prepare('SELECT hash, uploader_id FROM photos WHERE id = ?').get(id) as { hash: string; uploader_id: string } | undefined;
      if (r) this.db.prepare('INSERT INTO photo_blocks (hash, user_id, at) VALUES (?, ?, ?)').run(r.hash, r.uploader_id, this.now());
    }
  }

  isKnownBlocked(hash: string): boolean {
    return !!hash && !!this.db.prepare('SELECT 1 FROM photo_blocks WHERE hash = ?').get(hash);
  }

  /** 規則用的上傳者紀錄：通過的照片數、30 天內被擋次數。 */
  uploaderRecord(userId: string): { approved: number; strikes: number } {
    const approved = (this.db.prepare("SELECT COUNT(*) AS n FROM photos WHERE uploader_id = ? AND status = 'ok'").get(userId) as { n: number }).n;
    const strikes = (this.db.prepare('SELECT COUNT(*) AS n FROM photo_blocks WHERE user_id = ? AND at > ?').get(userId, this.now() - STRIKE_DAYS * 86_400_000) as { n: number }).n;
    return { approved, strikes };
  }

  /** 相簿內容：大家看得到通過審核的；上傳者另外看得到自己審核中或沒通過的。 */
  albumPhotos(roomKey: string, viewerId: string): Photo[] {
    const t = this.now();
    return (this.db
      .prepare("SELECT * FROM photos WHERE room_key = ? AND expires_at > ? AND (status = 'ok' OR (uploader_id = ? AND status IN ('checking','review','blocked'))) ORDER BY created_at")
      .all(roomKey, t, viewerId) as Record<string, unknown>[]).map((r) => this.photo(r));
  }

  /** 我的相簿：還在保存期間（最多 1 天）的聚會照片。 */
  myAlbums(userId: string): { roomKey: string; roomCode: string; first: number; count: number; cover: string | null }[] {
    const t = this.now();
    return (this.db
      .prepare(
        `SELECT m.room_key AS roomKey, m.room_code AS roomCode, MIN(p.created_at) AS first, COUNT(p.id) AS count,
           (SELECT id FROM photos c WHERE c.room_key = m.room_key AND c.status = 'ok' AND c.expires_at > ? ORDER BY c.kind = 'group' DESC, c.created_at LIMIT 1) AS cover
         FROM album_members m JOIN photos p ON p.room_key = m.room_key AND p.status = 'ok' AND p.expires_at > ?
         WHERE m.user_id = ? GROUP BY m.room_key ORDER BY first DESC LIMIT 50`,
      )
      .all(t, t, userId) as { roomKey: string; roomCode: string; first: number; count: number; cover: string | null }[]);
  }

  /** 移除照片：上傳者、照片裡的人（同房間的成員）都可以要求，立刻不再顯示。 */
  removePhoto(id: string, userId: string): Photo | { error: string } {
    const p = this.getPhoto(id);
    if (!p || p.status === 'removed') return { error: 'not_found' };
    if (p.uploaderId !== userId && !this.isAlbumMember(p.roomKey, userId)) return { error: 'not_found' };
    this.setPhotoStatus(id, 'removed', p.uploaderId === userId ? 'uploader' : 'member_request');
    return this.getPhoto(id)!;
  }

  /** 管理者審核佇列。 */
  photoQueue(status: PhotoStatus | null): Photo[] {
    const rows = (status
      ? this.db.prepare('SELECT * FROM photos WHERE status = ? ORDER BY created_at DESC LIMIT 200').all(status)
      : this.db.prepare("SELECT * FROM photos WHERE status != 'removed' ORDER BY created_at DESC LIMIT 200").all()) as Record<string, unknown>[];
    return rows.map((r) => this.photo(r));
  }

  /** 過期（最多 1 天）或已移除的照片：回傳要刪檔的 id，資料列一併刪除。 */
  purgePhotos(): string[] {
    const t = this.now();
    const ids = (this.db.prepare("SELECT id FROM photos WHERE expires_at <= ? OR status IN ('removed','blocked')").all(t) as { id: string }[]).map((r) => r.id);
    this.db.prepare("DELETE FROM photos WHERE expires_at <= ? OR status IN ('removed','blocked')").run(t);
    this.db.prepare('DELETE FROM album_members WHERE joined_at <= ? AND room_key NOT IN (SELECT room_key FROM photos)').run(t - PHOTO_DAYS * 86_400_000);
    return ids;
  }

  /* ---------- 簽到出席 ---------- */

  /** 記錄或更新一筆簽到（同一場同一人只有一筆）。 */
  saveCheckin(c: { roomKey: string; roomCode: string; hostUserId: string | null; eventName: string; pid: string; userId: string | null; name: string; verified: boolean; at: number }): void {
    this.db
      .prepare(
        `INSERT INTO attendance (room_key, pid, room_code, host_user_id, event_name, user_id, name, verified, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(room_key, pid) DO UPDATE SET verified = excluded.verified, event_name = excluded.event_name, name = excluded.name`,
      )
      .run(c.roomKey, c.pid, c.roomCode, c.hostUserId, c.eventName, c.userId, c.name, c.verified ? 1 : 0, c.at);
  }

  setEventName(roomKey: string, name: string): void {
    this.db.prepare('UPDATE attendance SET event_name = ? WHERE room_key = ?').run(name, roomKey);
  }

  /** 主持人的出席歷史：每場聚會一列，最新在前；同名聚會可以看出席變化。 */
  attendanceHistory(hostUserId: string): { roomKey: string; eventName: string; date: number; total: number; verified: number }[] {
    return this.db
      .prepare(
        `SELECT room_key AS roomKey, MAX(event_name) AS eventName, MIN(at) AS date, COUNT(*) AS total, SUM(verified) AS verified
         FROM attendance WHERE host_user_id = ? GROUP BY room_key ORDER BY date DESC LIMIT 100`,
      )
      .all(hostUserId) as { roomKey: string; eventName: string; date: number; total: number; verified: number }[];
  }

  /** 某一場的出席名單（只給那場的主持人）。 */
  attendanceList(hostUserId: string, roomKey: string): { name: string; at: number; verified: boolean }[] {
    return (this.db.prepare('SELECT name, at, verified FROM attendance WHERE host_user_id = ? AND room_key = ? ORDER BY at').all(hostUserId, roomKey) as { name: string; at: number; verified: number }[]).map(
      (r) => ({ name: r.name, at: r.at, verified: r.verified === 1 }),
    );
  }
}
