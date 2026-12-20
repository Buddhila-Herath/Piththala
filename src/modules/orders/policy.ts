/**
 * orders policy — Carts, quotes, purchases, suborders, order lines and idempotent checkout (spec p.6, p.8, D07–D08).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const ordersPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
