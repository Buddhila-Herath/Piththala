import { AppError } from "@/lib/errors";
import { deriveKey, hmac, safeEqual } from "@/lib/security/keys";

/**
 * CSRF tokens for unsafe /api/v1 requests and Server Action forms (ADR-016; spec p.19; 03 A05, B05).
 *
 * token = HMAC-SHA256(derived csrf key, sessionId + ":" + purpose), base64url.
 *
 * - Bound to the session: a token from one session is useless in another, and rotating the session
 *   on sign-in or a privilege change invalidates it.
 * - Bound to a purpose, so a form token cannot stand in for an API token.
 * - Stateless: nothing to store, nothing to clean up.
 * - Compared in constant time.
 *
 * The same-origin check in proxy.ts remains the outer layer; this token is the second.
 */
export const CSRF_HEADER = "x-csrf-token";
export const CSRF_COOKIE = "piththala-csrf";
export const CSRF_FIELD = "csrfToken";

export type CsrfPurpose = "api" | "form";

export function csrfToken(secret: string, sessionId: string, purpose: CsrfPurpose = "api"): string {
  return hmac(deriveKey(secret, "csrf"), `${sessionId}:${purpose}`);
}

export function verifyCsrfToken(
  secret: string,
  sessionId: string,
  candidate: string | null | undefined,
  purpose: CsrfPurpose = "api",
): boolean {
  if (!candidate || candidate.length > 128) return false;
  return safeEqual(candidate, csrfToken(secret, sessionId, purpose));
}

/** Throws 403 `errors.csrf` unless the candidate token matches this session and purpose. */
export function assertCsrf(
  secret: string,
  sessionId: string,
  candidate: string | null | undefined,
  purpose: CsrfPurpose = "api",
): void {
  if (!verifyCsrfToken(secret, sessionId, candidate, purpose)) throw new AppError("FORBIDDEN", "errors.csrf");
}
