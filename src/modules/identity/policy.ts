/**
 * identity policy — Users, identities, sessions, addresses, privacy requests and platform grants (spec p.2, D01–D02).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny. A010–A013 (register, sign in, finish sign-in, recover) are public.
 */
import type { Requirement } from "@/lib/authz/policy";

const self = (): Requirement => ({ scope: "self" });

export const identityPolicy = {
  /** A014 Open account */
  openAccount: self,
  /** A015 Save profile */
  saveProfile: self,
  /** A016 Sign out */
  signOut: self,
  /** A017 Manage security */
  manageSecurity: self,
  /** A018 View sessions */
  viewSessions: self,
  /** A019 Revoke session: ownership is enforced by the repository predicate (404 for others). */
  revokeSession: self,
} satisfies Record<string, (...args: never[]) => Requirement>;
