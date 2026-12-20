import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";

/**
 * Idempotency keys for writes whose repetition matters (ADR-016; spec p.19; 06 API08).
 *
 * The key row is reserved inside the business transaction with INSERT … ON CONFLICT DO NOTHING:
 *
 * - First request: the row is inserted, the operation runs, its response is stored, and all of it
 *   commits together. If the operation fails, the reservation rolls back with it.
 * - Concurrent duplicate: PostgreSQL makes the second insert wait for the first transaction; it then
 *   sees the committed row and replays the stored response, so the operation runs exactly once.
 * - Same key, different input: 409 `errors.idempotencyMismatch`.
 * - Expired key (24 h): replaced, and the operation runs again.
 *
 * The caller rechecks authority before calling (a replay never bypasses authorization), and keys are
 * never logged (logger.ts redacts the header).
 */
export const IDEMPOTENCY_HEADER = "idempotency-key";
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const KEY_SHAPE = /^[A-Za-z0-9_-]{8,128}$/;

export interface StoredResponse<T> {
  status: number;
  body: T;
}

export interface IdempotentResult<T> extends StoredResponse<T> {
  replayed: boolean;
}

/** Canonical JSON: object keys sorted at every depth, bigint as a decimal string. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return typeof value === "bigint" ? JSON.stringify(value.toString(10)) : (JSON.stringify(value) ?? "null");
  }
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
}

export const inputDigest = (input: unknown) => createHash("sha256").update(stableJson(input)).digest("hex");

/** Validates the header value; a malformed key is a 422 on the header, never silently ignored. */
export function parseIdempotencyKey(raw: string | null | undefined): string {
  if (!raw || !KEY_SHAPE.test(raw)) {
    throw new AppError("VALIDATION", "errors.validation", [{ field: "Idempotency-Key", code: "invalid_format" }]);
  }
  return raw;
}

export interface IdempotencyScope {
  /** Who: a user id (or a guest digest). Keys are only ever matched within one subject. */
  subject: string;
  /** What: a stable operation name, e.g. "application.submit". */
  operation: string;
  key: string;
  input: unknown;
  now: Date;
}

export async function idempotent<T>(
  client: PrismaClient,
  scope: IdempotencyScope,
  run: (tx: Tx) => Promise<StoredResponse<T>>,
): Promise<IdempotentResult<T>> {
  const digest = inputDigest(scope.input);
  const expires = new Date(scope.now.getTime() + IDEMPOTENCY_TTL_MS);
  return client.$transaction(async (tx) => {
    // An expired key no longer protects anything; free it before reserving.
    await tx.idempotency.deleteMany({
      where: { subject: scope.subject, operation: scope.operation, key: scope.key, expires: { lte: scope.now } },
    });
    const reserved = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO "Idempotency" ("id", "subject", "operation", "key", "digest", "expires", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${scope.subject}, ${scope.operation}, ${scope.key}, ${digest}, ${expires}, ${scope.now})
      ON CONFLICT ("subject", "operation", "key") DO NOTHING
      RETURNING "id"`;

    if (reserved.length === 0) {
      const existing = await tx.idempotency.findUniqueOrThrow({
        where: { subject_operation_key: { subject: scope.subject, operation: scope.operation, key: scope.key } },
      });
      if (existing.digest !== digest) throw new AppError("CONFLICT", "errors.idempotencyMismatch");
      const stored = existing.response as unknown as StoredResponse<T> | null;
      if (!stored) throw new AppError("CONFLICT", "errors.conflict");
      return { ...stored, replayed: true };
    }

    const response = await run(tx);
    await tx.idempotency.update({
      where: { id: reserved[0].id },
      data: { response: JSON.parse(stableJson(response)) as object },
    });
    return { ...response, replayed: false };
  });
}
