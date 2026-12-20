import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, staticSecurityHeaders } from "@/lib/security/headers";
import { isSafeMethod, isSameOriginRequest } from "@/lib/security/origin";
import { clientKey } from "@/lib/security/client-key";
import { limiters } from "@/lib/security/rate-limit";

/**
 * Edge of every request (Next.js 16 "proxy", formerly middleware). Optimistic checks only — real
 * authorization happens in services (spec p.2; 03-security-mechanism.md A09).
 *
 *  - Request ID for correlation (O04, B07)
 *  - Per-request CSP nonce and security headers (F04, P03, P11)
 *  - Same-origin enforcement for unsafe /api methods (A05, P04)
 *  - Coarse per-IP API rate limits (B04, P30)
 */
const production = process.env.NODE_ENV === "production";
const appOrigin = new URL(process.env.APP_URL ?? "http://localhost:3000").origin;
const allowedOrigins = [appOrigin];

const trustProxy = process.env.TRUST_PROXY === "true";

function deny(status: number, code: string, requestId: string): NextResponse {
  return NextResponse.json(
    { error: { code, messageKey: `errors.${code.toLowerCase()}`, requestId } },
    { status, headers: { "x-request-id": requestId, "Cache-Control": "no-store" } },
  );
}

export function proxy(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi) {
    const unsafe = !isSafeMethod(request.method);
    if (unsafe && !isSameOriginRequest(request.headers, allowedOrigins)) {
      return deny(403, "FORBIDDEN", requestId);
    }
    const result = (unsafe ? limiters.apiWrite : limiters.apiRead).hit(
      `${clientKey(request.headers, trustProxy)}:${unsafe ? "w" : "r"}`,
    );
    if (!result.allowed) {
      const res = deny(429, "RATE_LIMITED", requestId);
      res.headers.set("Retry-After", String(Math.ceil((result.resetAt - Date.now()) / 1000)));
      return res;
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, {
    dev: !production,
    r2PublicUrl: process.env.R2_PUBLIC_URL || undefined,
    sentry: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("x-request-id", requestId);
  for (const [k, v] of Object.entries(staticSecurityHeaders(production))) response.headers.set(k, v);
  if (isApi) response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: [
    // API routes always pass through: prefetch headers are client-controlled, so they must never
    // skip the origin check or rate limit (03 A05, B04).
    "/api/:path*",
    {
      source: "/((?!api/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|fonts/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
