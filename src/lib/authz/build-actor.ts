import { PLATFORM_GRANTS, ROOT_GRANT, SHOP_GRANTS, type PlatformGrant, type ShopGrant } from "@/lib/domain/values";
import { GUEST, type Actor, type ShopMembershipScope } from "./actor";

/** Plain records an actor is derived from (identity repository output, decoupled from Prisma types). */
export interface ActorSource {
  state: string;
  platformGrants: { grant: string }[];
  memberships: { id: string; shopId: string; role: string; shop: { state: string }; grants: { grant: string }[] }[];
}

const isPlatformGrant = (g: string): g is PlatformGrant => (PLATFORM_GRANTS as readonly string[]).includes(g);
const isShopGrant = (g: string): g is ShopGrant => (SHOP_GRANTS as readonly string[]).includes(g);
const ACCOUNT_STATES = ["ACTIVE", "SUSPENDED", "ARCHIVED"] as const;

/**
 * Builds the request Actor from trusted server records only (03 A09; spec p.2). Unknown grant names,
 * roles and states are dropped rather than trusted, so a bad row can only reduce access (fail closed).
 * STAFF memberships of a shop still in SETUP confer nothing; only its OWNER may act there.
 */
export function buildActor(userId: string | null, source: ActorSource | null, opts: { mfa: boolean }): Actor {
  if (!userId || !source) return GUEST;
  const state = (ACCOUNT_STATES as readonly string[]).includes(source.state)
    ? (source.state as Actor["state"])
    : "SUSPENDED";

  const shops = new Map<string, ShopMembershipScope>();
  for (const m of source.memberships) {
    if (m.role !== "OWNER" && m.role !== "STAFF") continue;
    if (m.shop.state === "SETUP" && m.role !== "OWNER") continue;
    if (m.shop.state !== "SETUP" && m.shop.state !== "ACTIVE") continue;
    shops.set(m.shopId, {
      shopId: m.shopId,
      membershipId: m.id,
      role: m.role,
      grants: new Set(m.grants.map((g) => g.grant).filter(isShopGrant)),
    });
  }

  const grantNames = source.platformGrants.map((g) => g.grant);
  return {
    kind: "user",
    userId,
    state,
    mfa: opts.mfa,
    platform: { root: grantNames.includes(ROOT_GRANT), grants: new Set(grantNames.filter(isPlatformGrant)) },
    shops,
  };
}
