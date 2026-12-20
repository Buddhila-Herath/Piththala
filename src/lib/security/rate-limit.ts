/**
 * Fixed-window rate limiter — 03-security-mechanism.md A03, B04, P14, P30; spec p.11 "Abuse prevention".
 *
 * In-process store: correct for a single instance (local dev, one container). Before running more
 * than one replica, swap the store for a shared one (Postgres or Redis) behind the same interface.
 * Identity-sensitive limits live in shared-limit.ts (PostgreSQL), shared by every instance.
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = 50_000,
  ) {}

  hit(key: string, now = Date.now()): RateLimitResult {
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (this.buckets.size >= this.maxKeys) this.sweep(now);
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;
    return {
      allowed: bucket.count <= this.limit,
      remaining: Math.max(0, this.limit - bucket.count),
      resetAt: bucket.resetAt,
    };
  }

  private sweep(now: number) {
    for (const [k, b] of this.buckets) if (b.resetAt <= now) this.buckets.delete(k);
    // Still full: drop oldest entries to bound memory (P30).
    if (this.buckets.size >= this.maxKeys) {
      const excess = this.buckets.size - Math.floor(this.maxKeys * 0.9);
      let i = 0;
      for (const k of this.buckets.keys()) {
        if (i++ >= excess) break;
        this.buckets.delete(k);
      }
    }
  }
}

/** Shared limiters by purpose. */
export const limiters = {
  apiWrite: new RateLimiter(60, 60_000),
  apiRead: new RateLimiter(300, 60_000),
};
