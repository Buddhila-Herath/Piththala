/**
 * CSRF defence for cookie-authenticated writes — 03-security-mechanism.md A05, P04; spec p.11.
 *
 * Layers: SameSite=Lax HttpOnly session cookies (Better Auth), Server Actions' built-in origin check,
 * and this same-origin check for every unsafe-method /api request. Spec p.19 additionally requires an
 * X-CSRF-Token + Idempotency-Key on writes; those are bound to the session in milestone 2.
 */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isSafeMethod(method: string): boolean {
  return SAFE_METHODS.has(method.toUpperCase());
}

/**
 * True when an unsafe request demonstrably comes from our own origin.
 * Fails closed: a missing Origin falls back to Sec-Fetch-Site, and if neither is present it is rejected.
 */
export function isSameOriginRequest(headers: Headers, allowedOrigins: readonly string[]): boolean {
  const origin = headers.get("origin");
  if (origin) return allowedOrigins.includes(origin);
  const site = headers.get("sec-fetch-site");
  return site === "same-origin";
}
