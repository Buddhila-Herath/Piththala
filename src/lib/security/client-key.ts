/**
 * Rate-limit key for a request — 03 S04, B04, P30. Forwarding headers are client-controlled unless a
 * trusted reverse proxy overwrites them, so both X-Forwarded-For and X-Real-IP are read only when the
 * deployment says it sits behind one (TRUST_PROXY=true). Otherwise every caller shares one bucket,
 * which can throttle early but can never be evaded by forging a header.
 */
export const SHARED_CLIENT_KEY = "untrusted-network";

export function clientKey(headers: Headers, trustProxy: boolean): string {
  if (!trustProxy) return SHARED_CLIENT_KEY;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return headers.get("x-real-ip")?.trim() || SHARED_CLIENT_KEY;
}
