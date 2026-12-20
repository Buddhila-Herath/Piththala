/**
 * Response security headers — 03-security-mechanism.md F04, P03 (CSP as a second XSS layer),
 * P11 (clickjacking via frame-ancestors), S04 (HSTS in production).
 *
 * Scripts: nonce + strict-dynamic, no unsafe-inline. Styles allow inline *attributes* because chart
 * and UI libraries set style="" on elements; style injection cannot run script under this policy.
 */
export function buildCsp(nonce: string, opts: { dev: boolean; r2PublicUrl?: string; sentry?: boolean }): string {
  const img = ["'self'", "blob:", "data:"];
  if (opts.r2PublicUrl) img.push(new URL(opts.r2PublicUrl).origin);
  const connect = ["'self'"];
  if (opts.sentry)
    connect.push("https://*.ingest.sentry.io", "https://*.ingest.us.sentry.io", "https://*.ingest.de.sentry.io");
  if (opts.dev) connect.push("ws:");

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(opts.dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": img,
    "font-src": ["'self'"],
    "connect-src": connect,
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!opts.dev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

export function staticSecurityHeaders(production: boolean): Record<string, string> {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    ...(production ? { "Strict-Transport-Security": "max-age=63072000; includeSubDomains" } : {}),
  };
}

/** Private, per-user responses must never be cached by shared caches (F05). */
export const NO_STORE = { "Cache-Control": "no-store, max-age=0" } as const;
