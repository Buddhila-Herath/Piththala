/**
 * finance policy — Payments, claims, refunds, journal postings, payables and settlements (spec p.7, D09–D11).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const financePolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
