/**
 * inventory policy — Stock windows, reservations and movements; invariant 0 <= held <= capacity (spec p.8, D05, D08).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const inventoryPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
