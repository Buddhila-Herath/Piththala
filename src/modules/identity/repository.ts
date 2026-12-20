/**
 * identity repository — data access only. Every function takes a transaction-scoped client (Tx) and an
 * explicit owner or shop scope in its WHERE clause (spec p.1 "Repositories").
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";

export type IdentityTx = Tx;
type Client = Tx | PrismaClient;

/** A grant or membership counts only while unexpired. */
const current = (now: Date) => ({ OR: [{ expires: null }, { expires: { gt: now } }] });

/**
 * The records an Actor is built from, scoped to one user (spec p.2 "Policy evaluation order", step 1).
 * Memberships count only while ACTIVE and only in SETUP or ACTIVE shops; suspended shops confer nothing.
 */
export async function actorRecords(client: Client, userId: string, now: Date) {
  return client.user.findUnique({
    where: { id: userId },
    select: {
      state: true,
      platformGrants: { where: current(now), select: { grant: true } },
      memberships: {
        where: { state: "ACTIVE", ...current(now), shop: { state: { in: ["SETUP", "ACTIVE"] } } },
        select: {
          id: true,
          shopId: true,
          role: true,
          shop: { select: { state: true } },
          grants: { select: { grant: true } },
        },
      },
    },
  });
}

export type ActorRecords = NonNullable<Awaited<ReturnType<typeof actorRecords>>>;

/** Ends one session of this user. Returns false when it is not this user's session (404, never 403). */
export async function deleteOwnSession(client: Client, userId: string, sessionId: string): Promise<boolean> {
  const { count } = await client.session.deleteMany({ where: { id: sessionId, userId } });
  return count === 1;
}

/** Records platform-session activity for the 30-minute idle limit (ADR-014). */
export async function touchSession(client: Client, userId: string, sessionId: string, now: Date) {
  await client.session.updateMany({ where: { id: sessionId, userId }, data: { updatedAt: now } });
}

/** Device list for the security page: never the token (spec "without cookie or token values"). */
export async function listOwnSessions(client: Client, userId: string, now: Date) {
  return client.session.findMany({
    where: { userId, expires: { gt: now } },
    select: { id: true, createdAt: true, updatedAt: true, expires: true, userAgent: true, assurance: true },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });
}

export async function profileOf(client: Client, userId: string) {
  return client.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      locale: true,
      emailVerified: true,
      twoFactorEnabled: true,
      version: true,
      _count: {
        select: {
          purchases: true,
          wishlist: true,
          notices: { where: { seen: null } },
        },
      },
      privacyRequests: {
        select: { id: true, kind: true, state: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });
}

/** Optimistic update of the caller's own profile; false when the version is stale (409). */
export async function updateOwnProfile(
  client: Client,
  userId: string,
  version: number,
  data: { name: string; locale: string },
): Promise<number | null> {
  const { count } = await client.user.updateMany({
    where: { id: userId, version },
    data: { ...data, version: { increment: 1 } },
  });
  return count === 1 ? version + 1 : null;
}

export async function recentSecurityEvents(client: Client, userId: string) {
  return client.securityEvent.findMany({
    where: { userId },
    select: { id: true, kind: true, outcome: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}

/** Names of the shops behind the caller's memberships, for the workspace switcher. */
export async function shopNames(client: Client, shopIds: string[]) {
  if (shopIds.length === 0) return [];
  return client.shop.findMany({ where: { id: { in: shopIds } }, select: { id: true, name: true, slug: true } });
}
