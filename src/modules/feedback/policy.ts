/**
 * feedback policy — Verified reviews, replies, abuse reports and notices (spec p.9, D11).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const feedbackPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
