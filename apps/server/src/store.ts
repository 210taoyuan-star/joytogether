// 資料層（區塊 B 第一步）：帳號、登入工作階段、玩家免費額度、獎勵廣告紀錄。
// 測試階段用 Node 內建 SQLite；介面集中在 Store 類別，正式環境換 PostgreSQL 時只改這一層。
import { DatabaseSync } from 'node:sqlite';
import { SUGGEST_PER_DAY, SUGGEST_STATUSES, screenSuggestion, type SuggestKind, type SuggestStatus } from './suggestions.ts';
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
`;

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
}
