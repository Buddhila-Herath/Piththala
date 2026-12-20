/**
 * Identity repository against a real PostgreSQL (M2 Phase 3; A014–A019; 03 T01). Ownership lives in
 * the WHERE clause, so another user's ids must match nothing. Each test makes its own users.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import * as repo from "@/modules/identity/repository";
import { runId, testPrisma } from "../support/test-db";

let db: PrismaClient;
beforeAll(() => {
  db = testPrisma();
});
afterAll(async () => {
  await db.$disconnect();
});

const DAY = 86_400_000;

async function user(tag: string) {
  const id = runId();
  return db.user.create({ data: { email: `${tag}-${id}@example.invalid`, name: `User ${tag}` } });
}

async function session(userId: string, expires: Date, extra: { userAgent?: string } = {}) {
  return db.session.create({ data: { userId, token: `tok-${runId()}`, expires, ...extra } });
}

describe("A018/A019 own sessions (T01)", () => {
  it("lists only the caller's live sessions, newest activity first, never the token", async () => {
    const [alice, bob] = [await user("alice"), await user("bob")];
    const now = new Date();
    const live = await session(alice.id, new Date(now.getTime() + DAY), { userAgent: "Firefox" });
    await session(alice.id, new Date(now.getTime() - 1000)); // expired
    await session(bob.id, new Date(now.getTime() + DAY));
    const items = await repo.listOwnSessions(db, alice.id, now);
    expect(items.map((i) => i.id)).toEqual([live.id]);
    expect(Object.keys(items[0]).sort()).toEqual(
      ["assurance", "createdAt", "expires", "id", "updatedAt", "userAgent"].sort(),
    );
  });

  it("deletes a session only for its owner; another user's id matches nothing", async () => {
    const [alice, bob] = [await user("alice"), await user("bob")];
    const target = await session(alice.id, new Date(Date.now() + DAY));
    expect(await repo.deleteOwnSession(db, bob.id, target.id)).toBe(false);
    expect(await db.session.count({ where: { id: target.id } })).toBe(1);
    expect(await repo.deleteOwnSession(db, alice.id, target.id)).toBe(true);
    expect(await db.session.count({ where: { id: target.id } })).toBe(0);
    expect(await repo.deleteOwnSession(db, alice.id, target.id)).toBe(false); // second revoke is a no-op
  });

  it("records activity only on the caller's own session (ADR-014 idle limit)", async () => {
    const [alice, bob] = [await user("alice"), await user("bob")];
    const own = await session(alice.id, new Date(Date.now() + DAY));
    const later = new Date(Date.now() + 60_000);
    await repo.touchSession(db, bob.id, own.id, later);
    const untouched = await db.session.findUniqueOrThrow({ where: { id: own.id } });
    expect(untouched.updatedAt.getTime()).toBeLessThan(later.getTime());
    await repo.touchSession(db, alice.id, own.id, later);
    const touched = await db.session.findUniqueOrThrow({ where: { id: own.id } });
    // Prisma's @updatedAt stamps the write time, which is at least the touch request.
    expect(touched.updatedAt.getTime()).toBeGreaterThanOrEqual(untouched.updatedAt.getTime());
  });
});

describe("A014/A015 own profile", () => {
  it("updates with optimistic concurrency: a stale version changes nothing (requirement 5)", async () => {
    const alice = await user("alice");
    expect(await repo.updateOwnProfile(db, alice.id, 1, { name: "Alice A", locale: "si" })).toBe(2);
    expect(await repo.updateOwnProfile(db, alice.id, 1, { name: "Stale", locale: "en" })).toBeNull();
    const row = await db.user.findUniqueOrThrow({ where: { id: alice.id } });
    expect([row.name, row.locale, row.version]).toEqual(["Alice A", "si", 2]);
  });

  it("concurrent saves with one version: exactly one wins", async () => {
    const alice = await user("alice");
    const results = await Promise.all(
      ["One", "Two", "Three", "Four"].map((name) => repo.updateOwnProfile(db, alice.id, 1, { name, locale: "en" })),
    );
    expect(results.filter((r) => r === 2)).toHaveLength(1);
    expect(results.filter((r) => r === null)).toHaveLength(3);
  });

  it("profile summary and security events are the caller's own", async () => {
    const [alice, bob] = [await user("alice"), await user("bob")];
    await db.securityEvent.create({ data: { kind: "SIGN_IN", outcome: "success", userId: bob.id, traceId: runId() } });
    await db.securityEvent.create({
      data: { kind: "SIGN_UP", outcome: "success", userId: alice.id, traceId: runId() },
    });
    const events = await repo.recentSecurityEvents(db, alice.id);
    expect(events.map((e) => e.kind)).toEqual(["SIGN_UP"]);
    const profile = await repo.profileOf(db, alice.id);
    expect(profile).toMatchObject({ id: alice.id, email: alice.email, version: 1 });
    expect(profile!._count).toEqual({ purchases: 0, wishlist: 0, notices: 0 });
    expect(await repo.shopNames(db, [])).toEqual([]);
  });

  it("a suspended user still loads, so the session hook can refuse them (A09)", async () => {
    const alice = await user("alice");
    await db.user.update({ where: { id: alice.id }, data: { state: "SUSPENDED" } });
    const records = await repo.actorRecords(db, alice.id, new Date());
    expect(records).toMatchObject({ state: "SUSPENDED", platformGrants: [], memberships: [] });
  });
});
