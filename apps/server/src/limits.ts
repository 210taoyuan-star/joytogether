// 頻率限制：防止有人寫程式大量開房、亂猜房號、狂開連線。
// 注意：聚會現場常常幾十到幾百人共用同一個 Wi-Fi（同一個對外 IP），所以上限要寬鬆，只擋明顯的濫用。

/** 固定時間窗計數：同一個 key 在 windowMs 內最多 max 次。 */
export class RateLimiter {
  private hits = new Map<string, { n: number; reset: number }>();
  private max: number;
  private windowMs: number;
  private now: () => number;
  constructor(max: number, windowMs: number, now: () => number = Date.now) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
  }

  /** 記一次；超過上限回傳 false（這次不算數）。 */
  take(key: string): boolean {
    const t = this.now();
    const h = this.hits.get(key);
    if (!h || h.reset <= t) {
      this.hits.set(key, { n: 1, reset: t + this.windowMs });
      if (this.hits.size > 50_000) this.sweep();
      return true;
    }
    if (h.n >= this.max) return false;
    h.n++;
    return true;
  }

  /** 已經用完額度（不記次數）。 */
  blocked(key: string): boolean {
    const h = this.hits.get(key);
    return !!h && h.reset > this.now() && h.n >= this.max;
  }

  sweep(): void {
    const t = this.now();
    for (const [k, h] of this.hits) if (h.reset <= t) this.hits.delete(k);
  }
}

/** 同時連線數。 */
export class ConcurrencyLimiter {
  private open = new Map<string, number>();
  private max: number;
  constructor(max: number) {
    this.max = max;
  }
  acquire(key: string): boolean {
    const n = this.open.get(key) ?? 0;
    if (n >= this.max) return false;
    this.open.set(key, n + 1);
    return true;
  }
  release(key: string): void {
    const n = (this.open.get(key) ?? 1) - 1;
    if (n <= 0) this.open.delete(key);
    else this.open.set(key, n);
  }
}

/** 正式上線用的上限（每個對外 IP）。 */
export const LIMITS = {
  /** 同時開著的連線。 */
  concurrent: 400,
  /** 每分鐘新連線。 */
  connectPerMin: 240,
  /** 每分鐘開房。 */
  createPerMin: 10,
  /** 每小時開房。 */
  createPerHour: 60,
  /** 每分鐘輸錯房號（防止猜房號）。 */
  badJoinPerMin: 20,
};

export function clientIp(headers: Record<string, string | string[] | undefined>, remote: string | undefined): string {
  const cf = headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf) return cf.trim();
  const xf = headers['x-forwarded-for'];
  const first = (Array.isArray(xf) ? xf[0] : xf)?.split(',')[0]?.trim();
  return first || remote || 'unknown';
}
