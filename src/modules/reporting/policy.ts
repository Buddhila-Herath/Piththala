/**
 * reporting policy — Scoped dashboards, daily series in Asia/Colombo and CSV exports (spec p.4, p.12).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const reportingPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
