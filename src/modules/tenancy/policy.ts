/**
 * tenancy policy — Seller applications, decisions, shops, memberships, shop grants and invitations (spec p.9, D02–D03).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const tenancyPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
