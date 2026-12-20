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
