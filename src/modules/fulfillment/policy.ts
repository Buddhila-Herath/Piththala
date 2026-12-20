/**
 * fulfillment policy — Suborder lifecycle, status events, tracking and shipping rules (spec p.9, D03, D08).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const fulfillmentPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
