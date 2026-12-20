import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";
import type { RateLimitResult } from "./rate-limit";

/**
 * Shared fixed-window limiter on PostgreSQL (ADR-019; spec p.11 "Abuse prevention"; 03 A03, B04, P14).
 * One atomic upsert per hit, so every app instance sees the same count. Used for identity-sensitive
 * operations only; the coarse per-client /api limiter in proxy.ts stays in-process.
 *
 * Keys must never contain raw personal data: pass subjectDigest(email), a user id or a client key.
 */
type Client = PrismaClient | Tx;

export interface SharedLimit {
  limit: number;
  windowMs: number;
}

const MIN = 60_000;

/** Limits per purpose (ADR-019). Changing one is a security decision: update docs/security-controls.md. */
export const SHARED_LIMITS = {
  /** Failed password sign-ins per account digest. */
  signInAccount: { limit: 10, windowMs: 15 * MIN },
  /** Failed password sign-ins across the whole service: a spraying signal, not a block. */
  signInService: { limit: 500, windowMs: 15 * MIN },
  /** Registrations per client address, when a trusted proxy supplies one (S04). */
  register: { limit: 10, windowMs: 60 * MIN },
  /** Registrations across the service when client addresses cannot be trusted: a flood guard. */
  registerService: { limit: 300, windowMs: 60 * MIN },
  /** Recovery (password reset, verification resend) per account digest. */
  recovery: { limit: 5, windowMs: 60 * MIN },
  /** Step-up and two-factor attempts per user: the library does not count step-up failures. */
  stepUp: { limit: 5, windowMs: 15 * MIN },
  /** Invitations sent per shop. */
  invitation: { limit: 30, windowMs: 60 * MIN },
  /** Evidence uploads per user. */
  evidenceUpload: { limit: 20, windowMs: 60 * MIN },
} satisfies Record<string, SharedLimit>;

export type SharedLimitName = keyof typeof SHARED_LIMITS;

export async function hitShared(
  client: Client,
  name: SharedLimitName,
  key: string,
  now = new Date(),
): Promise<RateLimitResult> {
  const { limit, windowMs } = SHARED_LIMITS[name];
  const bucket = `${name}:${key}`;
  const resetAt = new Date(now.getTime() + windowMs);
  const [row] = await client.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateBucket" ("id", "key", "count", "resetAt") VALUES (gen_random_uuid(), ${bucket}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count"   = CASE WHEN "RateBucket"."resetAt" <= ${now} THEN 1 ELSE "RateBucket"."count" + 1 END,
      "resetAt" = CASE WHEN "RateBucket"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateBucket"."resetAt" END
    RETURNING "count", "resetAt"`;
  return { allowed: row.count <= limit, remaining: Math.max(0, limit - row.count), resetAt: row.resetAt.getTime() };
}

/** Reads a bucket without counting (for checks that only record failures). */
export async function peekShared(client: Client, name: SharedLimitName, key: string, now = new Date()) {
  const { limit } = SHARED_LIMITS[name];
  const row = await client.rateBucket.findUnique({ where: { key: `${name}:${key}` } });
  const count = row && row.resetAt > now ? row.count : 0;
  return { allowed: count < limit, remaining: Math.max(0, limit - count) };
}

/** Clears a bucket, e.g. the account's failure count after a successful sign-in. */
export async function resetShared(client: Client, name: SharedLimitName, key: string) {
  await client.rateBucket.deleteMany({ where: { key: `${name}:${key}` } });
}

/** Removes expired buckets; run from the outbox job so the table stays small (P30). */
export async function sweepShared(client: Client, now = new Date()): Promise<number> {
  const { count } = await client.rateBucket.deleteMany({ where: { resetAt: { lte: now } } });
  return count;
}
