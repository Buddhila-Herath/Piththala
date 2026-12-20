/**
 * Open-redirect prevention — 03-security-mechanism.md P11; spec p.18 "Sign-in returns only to a safe
 * internal path". Returns a local path or the fallback; never an absolute or protocol-relative URL.
 */
const MAX_RETURN_PATH_LENGTH = 512;

export function safeReturnPath(candidate: string | null | undefined, fallback = "/"): string {
  if (!candidate || typeof candidate !== "string") return fallback;
  if (candidate.length > MAX_RETURN_PATH_LENGTH) return fallback;
  // Reject control characters, backslashes (browsers treat "\" like "/") and encoded variants.
  if (/[\u0000-\u001f\u007f\\]/.test(candidate)) return fallback;
  let decoded: string;
  try {
    decoded = decodeURIComponent(candidate);
  } catch {
    return fallback;
  }
  if (/[\\]/.test(decoded)) return fallback;
  if (!candidate.startsWith("/") || candidate.startsWith("//") || decoded.startsWith("//")) return fallback;
  try {
    const url = new URL(candidate, "http://local.invalid");
    if (url.origin !== "http://local.invalid") return fallback;
    if (url.pathname.startsWith("/api/")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
