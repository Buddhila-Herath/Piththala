import { forbidden, unauthenticated } from "@/lib/errors";
import type { PlatformGrant, ShopGrant } from "@/lib/domain/values";
import { isActiveUser, type Actor } from "./actor";

/**
 * Access rules (spec p.19 "Enforcement conventions"). Unlisted operations default to deny.
 *
 *   public   – anyone, including guests
 *   self     – any active signed-in account, acting on its own records
 *   member   – an active membership of at least one shop (workspace entry; per-shop checks still apply)
 *   shop     – active membership of `shopId` holding the named grant (owners hold all grants)
 *   owner    – Shop Admin (OWNER role) of `shopId`
 *   platform – platform staff holding the named grant with MFA, or a Super-admin
 *   root     – Super-admin only
 *
 * Ownership of the specific record is still enforced in the repository query predicate.
 */
export type Requirement =
  | { scope: "public" }
  | { scope: "self" }
  | { scope: "member" }
  | { scope: "shop"; shopId: string; grant: ShopGrant }
  | { scope: "owner"; shopId: string }
  | { scope: "platform"; grant: PlatformGrant }
  | { scope: "root" };

export type Decision = { allowed: true } | { allowed: false; reason: "unauthenticated" | "forbidden" };

const ALLOW: Decision = { allowed: true };
const NO_IDENTITY: Decision = { allowed: false, reason: "unauthenticated" };
const DENY: Decision = { allowed: false, reason: "forbidden" };

export function evaluate(actor: Actor, req: Requirement): Decision {
  if (req.scope === "public") return ALLOW;
  if (!isActiveUser(actor)) return actor.kind === "guest" ? NO_IDENTITY : DENY;

  switch (req.scope) {
    case "self":
      return ALLOW;
    case "member":
      return actor.shops.size > 0 ? ALLOW : DENY;
    case "owner": {
      const m = actor.shops.get(req.shopId);
      return m?.role === "OWNER" ? ALLOW : DENY;
    }
    case "shop": {
      const m = actor.shops.get(req.shopId);
      if (!m) return DENY;
      return m.role === "OWNER" || m.grants.has(req.grant) ? ALLOW : DENY;
    }
    case "platform":
      if (actor.platform.root) return actor.mfa ? ALLOW : DENY;
      return actor.mfa && actor.platform.grants.has(req.grant) ? ALLOW : DENY;
    case "root":
      return actor.platform.root && actor.mfa ? ALLOW : DENY;
    default: {
      const exhaustive: never = req;
      void exhaustive;
      return DENY;
    }
  }
}

/** Throws the contract error (401/403) when the requirement is not met. */
export function authorize(actor: Actor, req: Requirement): void {
  const decision = evaluate(actor, req);
  if (decision.allowed) return;
  throw decision.reason === "unauthenticated" ? unauthenticated() : forbidden();
}

export function can(actor: Actor, req: Requirement): boolean {
  return evaluate(actor, req).allowed;
}
