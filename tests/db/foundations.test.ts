/**
 * M2 Phase 2 foundations against a real PostgreSQL (05; ADR-016, ADR-018, ADR-019; owner
 * requirement 5). Each test uses unique keys, so runs never interfere, and cleans up after itself.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { GUEST } from "@/lib/authz/actor";
import { writeAudit, writeSecurityEvent } from "@/lib/audit";
import { idempotent, IDEMPOTENCY_TTL_MS } from "@/lib/idempotency";
import { claim, drain, enqueue, LEASE_MS, MAX_ATTEMPTS } from "@/lib/outbox";
import { hitShared, peekShared, resetShared, SHARED_LIMITS, sweepShared } from "@/lib/security/shared-limit";
import { subjectDigest } from "@/lib/security/keys";
import { enqueueMail, mailHandler } from "@/integrations/mail/outbox";
import type { MailMessage } from "@/integrations/mail";
import { runId, testPrisma } from "../support/test-db";

let db: PrismaClient;
beforeAll(() => {
  db = testPrisma();
});
afterAll(async () => {
  await db.$disconnect();
});

describe("ADR-016 / 06 API08 idempotency keys (requirement 5: duplicate submissions)", () => {
  const scope = (key: string, input: unknown, now = new Date()) => ({
    subject: "user-1",
    operation: "test.create",
    key,
    input,
    now,
  });

  it("runs once and replays the stored response for an identical retry", async () => {
    const key = runId();
    let runs = 0;
    const op = async () => ({ status: 201, body: { n: ++runs } });
    const first = await idempotent(db, scope(key, { a: 1, b: [2] }), op);
    const second = await idempotent(db, scope(key, { b: [2], a: 1 }), op); // key order does not matter
    expect(first).toEqual({ status: 201, body: { n: 1 }, replayed: false });
    expect(second).toEqual({ status: 201, body: { n: 1 }, replayed: true });
    expect(runs).toBe(1);
  });

  it("rejects the same key with different input as a 409 conflict", async () => {
    const key = runId();
    await idempotent(db, scope(key, { a: 1 }), async () => ({ status: 200, body: {} }));
    await expect(idempotent(db, scope(key, { a: 2 }), async () => ({ status: 200, body: {} }))).rejects.toMatchObject({
      code: "CONFLICT",
      messageKey: "errors.idempotencyMismatch",
    });
  });

  it("runs the operation exactly once under concurrent duplicates", async () => {
    const key = runId();
    let runs = 0;
    const op = async () => {
      runs += 1;
      await new Promise((r) => setTimeout(r, 50)); // hold the reservation while the others arrive
      return { status: 201, body: { ok: true } };
    };
    const results = await Promise.all(Array.from({ length: 6 }, () => idempotent(db, scope(key, { x: 1 }), op)));
    expect(runs).toBe(1);
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
    expect(results.every((r) => r.status === 201)).toBe(true);
  });

  it("releases the key when the operation fails, so a retry can succeed", async () => {
    const key = runId();
    await expect(
      idempotent(db, scope(key, {}), async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    const retry = await idempotent(db, scope(key, {}), async () => ({ status: 200, body: { ok: 1 } }));
    expect(retry.replayed).toBe(false);
  });

  it("treats an expired key as new", async () => {
    const key = runId();
    const t0 = new Date("2027-01-01T00:00:00Z");
    await idempotent(db, scope(key, { v: 1 }, t0), async () => ({ status: 200, body: { v: 1 } }));
    const later = new Date(t0.getTime() + IDEMPOTENCY_TTL_MS + 1);
    const again = await idempotent(db, scope(key, { v: 2 }, later), async () => ({ status: 200, body: { v: 2 } }));
    expect(again).toEqual({ status: 200, body: { v: 2 }, replayed: false });
  });
});

describe("ADR-019 shared rate limiter", () => {
  it("counts atomically across concurrent hits and blocks past the limit", async () => {
    const key = runId();
    const { limit } = SHARED_LIMITS.stepUp;
    const now = new Date();
    const results = await Promise.all(Array.from({ length: limit + 3 }, () => hitShared(db, "stepUp", key, now)));
    expect(results.filter((r) => r.allowed)).toHaveLength(limit);
    expect((await peekShared(db, "stepUp", key, now)).allowed).toBe(false);
  });

  it("starts a new window after the reset time and can be cleared", async () => {
    const key = runId();
    const t0 = new Date("2027-01-01T00:00:00Z");
    for (let i = 0; i < SHARED_LIMITS.recovery.limit + 1; i++) await hitShared(db, "recovery", key, t0);
    expect((await hitShared(db, "recovery", key, t0)).allowed).toBe(false);
    const after = new Date(t0.getTime() + SHARED_LIMITS.recovery.windowMs + 1);
    expect((await hitShared(db, "recovery", key, after)).allowed).toBe(true);
    await resetShared(db, "recovery", key);
    expect((await peekShared(db, "recovery", key, after)).remaining).toBe(SHARED_LIMITS.recovery.limit);
  });

  it("sweeps expired buckets", async () => {
    const key = runId();
    const t0 = new Date("2020-01-01T00:00:00Z");
    await hitShared(db, "register", key, t0);
    expect(await sweepShared(db, new Date())).toBeGreaterThanOrEqual(1);
    expect(await db.rateBucket.findUnique({ where: { key: `register:${key}` } })).toBeNull();
  });
});

describe("ADR-018 transactional outbox", () => {
  // Rows from other tests may be due; each test only asserts on its own event keys.
  const mine = (prefix: string) => ({ eventKey: { startsWith: prefix } });

  it("enqueues once per eventKey and only inside a committed transaction", async () => {
    const prefix = runId();
    await db.$transaction(async (tx) => {
      expect(await enqueue(tx, { eventKey: `${prefix}-a`, topic: "test", payload: {} })).toBe(true);
      expect(await enqueue(tx, { eventKey: `${prefix}-a`, topic: "test", payload: {} })).toBe(false);
    });
    await expect(
      db.$transaction(async (tx) => {
        await enqueue(tx, { eventKey: `${prefix}-b`, topic: "test", payload: {} });
        throw new Error("business change failed");
      }),
    ).rejects.toThrow();
    expect(await db.outbox.count({ where: mine(prefix) })).toBe(1);
  });

  it("never lets two workers claim the same row", async () => {
    const prefix = runId();
    const far = new Date("2001-01-01T00:00:00Z"); // due before anything else in the table
    for (let i = 0; i < 10; i++) await enqueue(db, { eventKey: `${prefix}-${i}`, topic: "test", payload: {} }, far);
    const now = new Date();
    const [a, b, c] = await Promise.all([claim(db, now, 500), claim(db, now, 500), claim(db, now, 500)]);
    const ids = [...a, ...b, ...c].filter((r) => r.eventKey.startsWith(prefix)).map((r) => r.id);
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
  });

  it("reclaims a row whose lease ran out", async () => {
    const prefix = runId();
    const t0 = new Date("2001-01-01T00:00:00Z");
    await enqueue(db, { eventKey: prefix, topic: "test", payload: {} }, t0);
    const first = (await claim(db, t0, 500)).find((r) => r.eventKey === prefix);
    expect(first?.attempts).toBe(1);
    expect((await claim(db, new Date(t0.getTime() + 1000), 500)).some((r) => r.eventKey === prefix)).toBe(false);
    const again = (await claim(db, new Date(t0.getTime() + LEASE_MS + 1), 500)).find((r) => r.eventKey === prefix);
    expect(again?.attempts).toBe(2);
  });

  it("sends mail in the recipient's locale, scrubs the payload and fails after the last attempt", async () => {
    const prefix = runId();
    const sent: MailMessage[] = [];
    const ok = mailHandler({ send: async (m) => (sent.push(m), { id: "x" }) });
    await enqueueMail(db, {
      eventKey: `${prefix}-si`,
      to: "buyer@example.invalid",
      locale: "si",
      template: "resetPassword",
      data: { name: "Nimal", url: "http://localhost:3000/si/reset-password?token=secret-token", minutes: 60 },
    });
    // Drain only this test's rows: other rows go to handlers that do not exist and are retried later.
    const onlyMine = {
      test: async () => {},
      mail: async (row: Parameters<typeof ok>[0]) => (row.eventKey.startsWith(prefix) ? ok(row) : undefined),
    };
    await drain(db, onlyMine, { limit: 500 });
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain("මුරපදය"); // Sinhala subject
    expect(sent[0].idempotencyKey).toBe(`${prefix}-si`);
    const row = await db.outbox.findUniqueOrThrow({ where: { eventKey: `${prefix}-si` } });
    expect(row.state).toBe("SENT");
    expect(JSON.stringify(row.payload)).not.toContain("secret-token");

    await enqueue(db, {
      eventKey: `${prefix}-bad`,
      topic: "mail",
      payload: { to: "x@example.invalid", template: "nope" },
    });
    const failing = {
      mail: async (row: Parameters<typeof ok>[0]) => (row.eventKey.startsWith(prefix) ? ok(row) : undefined),
    };
    let state = "";
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      // Make the row due again regardless of backoff, then drain.
      await db.outbox.update({ where: { eventKey: `${prefix}-bad` }, data: { nextRun: new Date("2001-01-01") } });
      await drain(db, failing, { limit: 500 });
      state = (await db.outbox.findUniqueOrThrow({ where: { eventKey: `${prefix}-bad` } })).state;
      if (state === "FAILED") break;
    }
    expect(state).toBe("FAILED");
  });
});

describe("03 L01–L04 audit and security events", () => {
  it("writes redacted before/after values and never stores raw emails in security events", async () => {
    const traceId = runId();
    await writeAudit(
      db,
      { actor: GUEST, traceId },
      {
        scope: "system",
        resource: "test",
        action: "redaction",
        before: { email: "owner@example.invalid", password: "hunter2" },
        after: { token: "abc", name: "Shop" },
      },
    );
    const audit = await db.audit.findFirstOrThrow({ where: { traceId } });
    expect(JSON.stringify(audit)).not.toMatch(/hunter2|owner@example|"abc"/);
    expect(audit.result).toBe("ALLOWED");

    const digest = subjectDigest("x".repeat(32), "Owner@Example.invalid ");
    await writeSecurityEvent(db, { kind: "SIGN_IN_FAILED", outcome: "failure", traceId, subjectDigest: digest });
    const event = await db.securityEvent.findFirstOrThrow({ where: { traceId } });
    expect(event.subjectDigest).toBe(subjectDigest("x".repeat(32), "owner@example.invalid"));
    expect(JSON.stringify(event)).not.toContain("example.invalid");
  });
});
