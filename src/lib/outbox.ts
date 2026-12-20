import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";

/**
 * Transactional outbox (ADR-018; spec p.9 "Notifications"; 01 CODE12–CODE14; 07 ERR04, ERR05).
 *
 * - enqueue() runs inside the business transaction, so the message exists exactly when the change does.
 * - claim() leases due rows with FOR UPDATE SKIP LOCKED: concurrent workers never take the same row.
 *   A lease that runs out (a crashed worker) makes the row due again.
 * - After a successful send the payload is scrubbed, so links with tokens do not outlive delivery.
 * - Failures back off exponentially with jitter; after MAX_ATTEMPTS the row is FAILED for an operator.
 * - One row per eventKey: enqueueing the same event twice is a no-op.
 */
type Client = PrismaClient | Tx;

export const LEASE_MS = 60_000;
export const MAX_ATTEMPTS = 8;
const BASE_DELAY_MS = 30_000;
const MAX_DELAY_MS = 6 * 60 * 60 * 1000;

export interface OutboxMessage {
  eventKey: string;
  topic: string;
  payload: Record<string, unknown>;
}

export interface OutboxRow {
  id: string;
  eventKey: string;
  topic: string;
  payload: unknown;
  attempts: number;
}

export async function enqueue(tx: Client, message: OutboxMessage, now = new Date()): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    INSERT INTO "Outbox" ("id", "eventKey", "topic", "payload", "nextRun", "updatedAt")
    VALUES (${randomUUID()}::uuid, ${message.eventKey}, ${message.topic}, ${JSON.stringify(message.payload)}::jsonb, ${now}, ${now})
    ON CONFLICT ("eventKey") DO NOTHING
    RETURNING "id"`;
  return rows.length === 1;
}

export async function claim(client: Client, now = new Date(), limit = 20): Promise<OutboxRow[]> {
  const leaseUntil = new Date(now.getTime() + LEASE_MS);
  return client.$queryRaw<OutboxRow[]>`
    UPDATE "Outbox" o
    SET "state" = 'LEASED', "leaseUntil" = ${leaseUntil}, "attempts" = o."attempts" + 1,
        "version" = o."version" + 1, "updatedAt" = ${now}
    WHERE o."id" IN (
      SELECT "id" FROM "Outbox"
      WHERE ("state" = 'READY' AND "nextRun" <= ${now}) OR ("state" = 'LEASED' AND "leaseUntil" <= ${now})
      ORDER BY "nextRun"
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING o."id", o."eventKey", o."topic", o."payload", o."attempts"`;
}

/**
 * Rows are finished only while still held by this claim (same attempt number, still LEASED): a worker
 * whose lease ran out cannot overwrite the outcome of the worker that re-claimed the row.
 */
const held = (row: Pick<OutboxRow, "id" | "attempts">) => ({ id: row.id, attempts: row.attempts, state: "LEASED" });

export async function markSent(client: Client, row: Pick<OutboxRow, "id" | "attempts">, now = new Date()) {
  await client.outbox.updateMany({
    where: held(row),
    data: { state: "SENT", leaseUntil: null, payload: { scrubbed: true }, version: { increment: 1 }, updatedAt: now },
  });
}

/** Exponential backoff with full jitter: 30 s, 60 s, 120 s … capped at 6 h. */
export function backoffMs(attempts: number, jitter: (max: number) => number = (max) => randomInt(max + 1)): number {
  const ceiling = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1));
  return Math.max(BASE_DELAY_MS / 2, jitter(ceiling));
}

export async function markFailed(client: Client, row: OutboxRow, now = new Date()) {
  const final = row.attempts >= MAX_ATTEMPTS;
  await client.outbox.updateMany({
    where: held(row),
    data: final
      ? { state: "FAILED", leaseUntil: null, version: { increment: 1 }, updatedAt: now }
      : {
          state: "READY",
          leaseUntil: null,
          nextRun: new Date(now.getTime() + backoffMs(row.attempts)),
          version: { increment: 1 },
          updatedAt: now,
        },
  });
  return final ? "FAILED" : "RETRY";
}

export type OutboxHandler = (row: OutboxRow) => Promise<void>;

export interface DrainResult {
  sent: number;
  retried: number;
  failed: number;
}

/**
 * Claims one batch and hands each row to its topic handler. A row whose topic has no handler fails
 * like any other error, so a typo cannot silently drop mail. Errors are reported by `onError` with the
 * row id only; payloads may hold personal data and links.
 */
export async function drain(
  client: PrismaClient,
  handlers: Record<string, OutboxHandler>,
  options: { now?: () => Date; limit?: number; onError?: (rowId: string, err: unknown) => void } = {},
): Promise<DrainResult> {
  const now = options.now ?? (() => new Date());
  const result: DrainResult = { sent: 0, retried: 0, failed: 0 };
  const rows = await claim(client, now(), options.limit);
  for (const row of rows) {
    try {
      const handler = handlers[row.topic];
      if (!handler) throw new Error(`no outbox handler for topic ${row.topic}`);
      await handler(row);
      await markSent(client, row, now());
      result.sent += 1;
    } catch (err) {
      options.onError?.(row.id, err);
      if ((await markFailed(client, row, now())) === "FAILED") result.failed += 1;
      else result.retried += 1;
    }
  }
  return result;
}
