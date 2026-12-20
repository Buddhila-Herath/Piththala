import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/domain/limits";
import type { FieldErrorKey } from "@/lib/forms";

/**
 * Password acceptance (owner decision D4; ADR-013; 03 A02; NIST SP 800-63B §3.1.1.2).
 *
 * - Length 10–128. No composition rules, no forced rotation.
 * - Refused when it appears, ignoring case, in the pinned list of passwords from real breaches
 *   (data/passwords/common-10plus.txt; provenance, licence and update procedure in PROVENANCE.md).
 * - Refused when it contains the service name or the account's email name.
 *
 * Checked at registration, reset and change, inside Better Auth's own hooks, so no caller of the
 * library's server API can skip it.
 */
const LIST_PATH = join(process.cwd(), "data", "passwords", "common-10plus.txt");
const CONTEXT_WORDS = ["piththala"];

let list: ReadonlySet<string> | undefined;

function commonPasswords(): ReadonlySet<string> {
  // Fail closed: if the list is missing the server refuses to start accepting passwords.
  list ??= new Set(readFileSync(LIST_PATH, "utf8").split("\n").filter(Boolean));
  return list;
}

export function isCommonPassword(password: string): boolean {
  return commonPasswords().has(password.toLowerCase());
}

export function passwordProblem(password: unknown, context: { email?: string | null } = {}): FieldErrorKey | null {
  if (typeof password !== "string") return "required";
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) return "passwordLength";
  const lower = password.toLowerCase();
  if (isCommonPassword(password)) return "passwordCommon";
  const local = context.email?.split("@")[0]?.toLowerCase();
  const words = local && local.length >= 4 ? [...CONTEXT_WORDS, local] : CONTEXT_WORDS;
  if (words.some((w) => lower.includes(w))) return "passwordCommon";
  return null;
}

/** Number of entries loaded, for the health of the control (tests and operator checks). */
export const commonPasswordCount = () => commonPasswords().size;
