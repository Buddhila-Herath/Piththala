import { notFound } from "@/lib/errors";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Better Auth's own HTTP endpoints are closed (ADR-013 amendment, 2026-12-21; 03 A05, A10, B04).
 * Every identity flow goes through /api/v1/auth/*, /api/v1/me* or Server Actions, which call the
 * library's server API (`auth.api`) behind this app's CSRF, throttling, audit and wording rules.
 * Leaving the catch-all open would expose a state-changing GET (/verify-email), unused endpoints
 * and a second route to sign-up and sign-in that skips those wrappers.
 */
const closed = route(async () => {
  throw notFound();
});

export const GET = closed;
export const POST = closed;
