import type { PlatformGrant, ShopGrant } from "@/lib/domain/values";

/**
 * The resolved caller for one request (spec p.2 "Policy evaluation order", step 1).
 * Built on the server from the session plus current grants — never from browser state.
 */
export interface ShopMembershipScope {
  shopId: string;
  membershipId: string;
  role: "OWNER" | "STAFF";
  grants: ReadonlySet<ShopGrant>;
}

export interface Actor {
  kind: "guest" | "user";
  userId: string | null;
  /** Account status; anything but ACTIVE is treated as signed out for writes. */
  state: "ACTIVE" | "SUSPENDED" | "ARCHIVED" | null;
  /** MFA assurance of the current session (platform grants require MFA). */
  mfa: boolean;
  platform: {
    root: boolean;
    grants: ReadonlySet<PlatformGrant>;
  };
  /** Active memberships of ACTIVE (or SETUP, for owners) shops, keyed by shopId. */
  shops: ReadonlyMap<string, ShopMembershipScope>;
}

export const GUEST: Actor = Object.freeze({
  kind: "guest",
  userId: null,
  state: null,
  mfa: false,
  platform: { root: false, grants: new Set<PlatformGrant>() },
  shops: new Map<string, ShopMembershipScope>(),
});

export function isActiveUser(actor: Actor): actor is Actor & { userId: string } {
  return actor.kind === "user" && actor.userId !== null && actor.state === "ACTIVE";
}
