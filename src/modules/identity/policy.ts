/**
 * identity policy — Users, identities, sessions, addresses, privacy requests and platform grants (spec p.2, D01–D02).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const identityPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
