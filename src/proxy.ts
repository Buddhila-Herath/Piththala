import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, staticSecurityHeaders } from "@/lib/security/headers";
import { isSafeMethod, isSameOriginRequest } from "@/lib/security/origin";
import { problemOf, problemResponse } from "@/lib/errors";
import { newTraceId } from "@/lib/trace";
import { clientKey } from "@/lib/security/client-key";
import { limiters } from "@/lib/security/rate-limit";
import { LOCALE_COOKIE } from "@/i18n/config";
import { localizedPath, preferredLocale, splitLocalePath } from "@/i18n/locale-path";

/**
 * Edge of every request (Next.js 16 "proxy", formerly middleware). Optimistic checks only — real
 * authorization happens in services (spec p.2; 03-security-mechanism.md A09).
 *
 *  - Trace ID (x-request-id) for correlation (07 ERR10; O04, B07)
 *  - Per-request CSP nonce and security headers (F04, P03, P11)
 *  - Same-origin enforcement for unsafe /api methods (A05, P04)
 *  - Coarse per-IP API rate limits (B04, P30)
 *  - Locale URLs (10 SEO08): /si/x is served by the route file for /x; unprefixed pages redirect
 *    to the preferred locale. A prefixed /api path is never rewritten onto the API, because a
 *    rewrite does not re-enter the proxy and would skip the checks above.
 */
const production = process.env.NODE_ENV === "production";
const appOrigin = new URL(process.env.APP_URL ?? "http://localhost:3000").origin;
const allowedOrigins = [appOrigin];

const trustProxy = process.env.TRUST_PROXY === "true";

export function proxy(request: NextRequest) {
  // Always server-generated: a client-supplied x-request-id is overwritten below (07 ERR10).
  const traceId = newTraceId();
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi) {
    const rejection = rejectApiRequest(request, traceId);
    if (rejection) return rejection;
    return withSecurityHeaders(forward(request, traceId), traceId, { noStore: true });
  }

  const localized = splitLocalePath(pathname);
  if (!localized) return withSecurityHeaders(redirectToPreferredLocale(request), traceId);
  if (localized.rest === "/api" || localized.rest.startsWith("/api/")) {
    return problemResponse(problemOf("NOT_FOUND", traceId));
  }
  return withSecurityHeaders(forward(request, traceId, localized), traceId);
}

/** Same-origin rule for unsafe methods and per-client rate limits (A05, B04); null when allowed. */
function rejectApiRequest(request: NextRequest, traceId: string): Response | null {
  const unsafe = !isSafeMethod(request.method);
  if (unsafe && !isSameOriginRequest(request.headers, allowedOrigins)) {
    return problemResponse(problemOf("FORBIDDEN", traceId));
  }
  const result = (unsafe ? limiters.apiWrite : limiters.apiRead).hit(
    `${clientKey(request.headers, trustProxy)}:${unsafe ? "w" : "r"}`,
  );
  if (result.allowed) return null;
  const retryAfterS = Math.ceil((result.resetAt - Date.now()) / 1000);
  return problemResponse(problemOf("RATE_LIMITED", traceId), { "Retry-After": String(retryAfterS) });
}

/** Unprefixed page URL: send the visitor to the same path in their preferred language (SEO08). */
function redirectToPreferredLocale(request: NextRequest): NextResponse {
  const target = request.nextUrl.clone();
  const locale = preferredLocale(request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get("accept-language"));
  target.pathname = localizedPath(locale, request.nextUrl.pathname);
  const redirect = NextResponse.redirect(target, 307);
  redirect.headers.set("Vary", "Cookie, Accept-Language");
  return redirect;
}

/**
 * Passes the request on with its trace ID and a fresh CSP nonce. A locale-prefixed page is rewritten
 * onto the unprefixed route file, with the locale handed to next-intl in its request header.
 */
function forward(request: NextRequest, traceId: string, localized?: { locale: string; rest: string }): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, {
    dev: !production,
    r2PublicUrl: process.env.R2_PUBLIC_URL || undefined,
    sentry: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  });
  const headers = new Headers(request.headers);
  headers.set("x-request-id", traceId);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);

  let response: NextResponse;
  if (localized) {
    headers.set("X-NEXT-INTL-LOCALE", localized.locale);
    const target = request.nextUrl.clone();
    target.pathname = localized.rest;
    response = NextResponse.rewrite(target, { request: { headers } });
  } else {
    response = NextResponse.next({ request: { headers } });
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

function withSecurityHeaders(response: NextResponse, traceId: string, { noStore = false } = {}): NextResponse {
  response.headers.set("x-request-id", traceId);
  for (const [k, v] of Object.entries(staticSecurityHeaders(production))) response.headers.set(k, v);
  if (noStore) response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: [
    // API routes always pass through: prefetch headers are client-controlled, so they must never
    // skip the origin check or rate limit (03 A05, B04).
    "/api/:path*",
    // Pages, prefetches included: a prefetch of /si/x needs the same locale rewrite as the visit.
    "/((?!api/|_next/|favicon.ico|robots.txt|sitemap.xml|fonts/).*)",
  ],
};
