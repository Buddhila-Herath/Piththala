/**
 * identity service — loads the actor and scope, validates input, applies policy and orchestrates the
 * transaction (spec p.1 "Application services"). Route handlers and server actions call these.
 */
import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { writeAudit, writeSecurityEvent } from "@/lib/audit";
import { GUEST, type Actor } from "@/lib/authz/actor";
import { buildActor } from "@/lib/authz/build-actor";
import { authorize, can } from "@/lib/authz/policy";
import { hasMfa, sessionVerdict } from "@/lib/authz/session-policy";
import { AppError, conflict, notFound } from "@/lib/errors";
import type { z } from "zod";
import type {
  changePasswordForm,
  profileForm,
  recoverForm,
  registerForm,
  resetForm,
  signInForm,
} from "@/lib/domain/identity-forms";
import { clientKey, SHARED_CLIENT_KEY } from "@/lib/security/client-key";
import { assertCsrf, CSRF_COOKIE, CSRF_HEADER, csrfToken, type CsrfPurpose } from "@/lib/security/csrf";
import { safeReturnPath } from "@/lib/security/redirect";
import { hitShared } from "@/lib/security/shared-limit";
import { traceIdFrom } from "@/lib/trace";
import { identityPolicy } from "./policy";
import * as repo from "./repository";

const trustProxy = () => process.env.TRUST_PROXY === "true";
const traceId = async () => traceIdFrom((await headers()).get("x-request-id"));

/** The verified Better Auth session for this request, or null. Cached per request. */
export const currentSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/**
 * The caller for this request, built from the verified session plus current grants (03 A09, B07).
 *
 * - ADR-014: the 30-day absolute cap, and the 30-minute idle and 12-hour caps for accounts holding any
 *   platform grant, are enforced here. An expired session is deleted, so it fails on every later
 *   request too (T04).
 * - MFA comes only from the server-set session assurance.
 * - ADR-020: with PLATFORM_CONSOLE_ENABLED off (the default), platform grants confer nothing.
 *
 * Errors propagate: if authorization cannot be evaluated, the request fails instead of guessing.
 */
export const currentActor = cache(async (): Promise<Actor> => {
  const session = await currentSession();
  if (!session) return GUEST;
  const now = new Date();
  const { user, session: s } = session;
  const records = await repo.actorRecords(db, user.id, now);
  const platform = (records?.platformGrants.length ?? 0) > 0;
  const verdict = sessionVerdict(
    { createdAt: new Date(s.createdAt), lastActive: new Date(s.updatedAt), expires: new Date(s.expiresAt) },
    platform,
    now,
  );
  if (!verdict.valid) {
    await repo.deleteOwnSession(db, user.id, s.id);
    return GUEST;
  }
  if (verdict.touch) await repo.touchSession(db, user.id, s.id, now);
  const actor = buildActor(user.id, records, { mfa: hasMfa(s.assurance) });
  if (env().PLATFORM_CONSOLE_ENABLED) return actor;
  return { ...actor, platform: { root: false, grants: new Set() } };
});

async function requireSelf(requirement: () => ReturnType<typeof identityPolicy.openAccount>) {
  const actor = await currentActor();
  authorize(actor, requirement());
  const session = (await currentSession())!;
  return { actor: actor as Actor & { userId: string }, session };
}

// ── CSRF (ADR-016) ──

/** Token for a Server Action form on this session, or null for guests. */
export async function formCsrfToken(): Promise<string | null> {
  const session = await currentSession();
  return session ? csrfToken(env().BETTER_AUTH_SECRET, session.session.id, "form") : null;
}

/** Checks a signed-in caller's token; guest forms rely on Next.js and proxy origin checks. */
export async function verifyCsrf(candidate: string | null | undefined, purpose: CsrfPurpose) {
  const session = await currentSession();
  if (!session) return;
  assertCsrf(env().BETTER_AUTH_SECRET, session.session.id, candidate, purpose);
}

export async function verifyApiCsrf() {
  await verifyCsrf((await headers()).get(CSRF_HEADER), "api");
}

/** Hands the API token to same-origin script in a SameSite=Strict cookie it can read (ADR-016). */
export async function issueApiCsrfCookie() {
  const session = await currentSession();
  if (!session) return;
  (await cookies()).set(CSRF_COOKIE, csrfToken(env().BETTER_AUTH_SECRET, session.session.id, "api"), {
    httpOnly: false,
    sameSite: "strict",
    secure: env().NODE_ENV === "production",
    path: "/",
  });
}

// ── Better Auth errors → contract errors (07 ERR01) ──

function codeOf(err: APIError): string {
  const body = err.body as { code?: string; message?: string } | undefined;
  return body?.code ?? body?.message ?? "";
}

/** Maps library errors to Problem codes and localized keys. Unknown errors stay unexpected (500). */
export function authError(err: unknown, tokenField = "token"): unknown {
  if (!(err instanceof APIError)) return err;
  const code = codeOf(err);
  switch (code) {
    case "PASSWORD_COMMON":
      return new AppError("VALIDATION", "errors.validation", [{ field: "password", code: "passwordCommon" }]);
    case "PASSWORD_LENGTH":
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return new AppError("VALIDATION", "errors.validation", [{ field: "password", code: "passwordLength" }]);
    case "INVALID_PASSWORD":
      return new AppError("VALIDATION", "errors.validation", [{ field: "currentPassword", code: "invalid" }]);
    case "INVALID_TOKEN":
    case "TOKEN_EXPIRED":
      return new AppError("VALIDATION", "errors.tokenInvalid", [{ field: tokenField, code: "invalid" }]);
    case "INVALID_EMAIL_OR_PASSWORD":
      return new AppError("UNAUTHENTICATED", "errors.invalidCredentials");
    case "EMAIL_NOT_VERIFIED":
      return new AppError("FORBIDDEN", "errors.emailNotVerified");
    case "ACCOUNT_NOT_ACTIVE":
      return new AppError("FORBIDDEN", "errors.accountNotActive");
  }
  if (err.statusCode === 429) return new AppError("RATE_LIMITED");
  return err;
}

async function callAuth<T>(fn: () => Promise<T>, tokenField?: string): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw authError(err, tokenField);
  }
}

// ── A010–A013 public identity flows ──

/** A010: the outcome is the same whether or not the email already has an account. */
export async function register(input: z.output<typeof registerForm>): Promise<void> {
  const h = await headers();
  const key = clientKey(h, trustProxy());
  const limit =
    key === SHARED_CLIENT_KEY ? await hitShared(db, "registerService", "all") : await hitShared(db, "register", key);
  if (!limit.allowed) throw new AppError("RATE_LIMITED");
  await callAuth(async () =>
    auth.api.signUpEmail({
      body: { name: input.name, email: input.email, password: input.password, locale: input.locale },
      headers: h,
    }),
  );
}

/**
 * A011: password sign-in. A fresh session is created; any session this browser already had is ended,
 * so a planted session cannot carry over (03 P15). Returns an internal path only (P11).
 */
export async function signIn(input: z.output<typeof signInForm>, returnTo?: string | null) {
  const h = await headers();
  const previous = await currentSession();
  await callAuth(async () =>
    auth.api.signInEmail({ body: { email: input.email, password: input.password }, headers: h }),
  );
  if (previous) await repo.deleteOwnSession(db, previous.user.id, previous.session.id);
  // Locale-free internal path: the client's locale-aware router adds the prefix back (ADR-011).
  const path = safeReturnPath(returnTo, "/account").replace(/^\/(en|si|ta)(?=\/|$)/, "") || "/";
  return { returnPath: path };
}

/** A013: identical acknowledgement for known and unknown emails; throttled per address. */
export async function requestPasswordReset(input: z.output<typeof recoverForm>): Promise<void> {
  await callAuth(async () => auth.api.requestPasswordReset({ body: { email: input.email }, headers: await headers() }));
}

/** Consumes a reset link once; every session of the account is revoked (A03, T04). */
export async function resetPassword(input: z.output<typeof resetForm>): Promise<void> {
  await callAuth(async () =>
    auth.api.resetPassword({ body: { token: input.token, newPassword: input.password }, headers: await headers() }),
  );
}

/** Confirms an email address with a POST (no state change on GET, 03 A05) and signs the user in. */
export async function verifyEmail(token: string): Promise<void> {
  await callAuth(async () => auth.api.verifyEmail({ query: { token }, headers: await headers() }));
}

// ── A014–A019 own account ──

/** A016: ends the current session and removes the API token cookie (F05). */
export async function signOut(): Promise<void> {
  const session = await currentSession();
  if (session) {
    await writeSecurityEvent(db, {
      kind: "SIGN_OUT",
      outcome: "success",
      traceId: await traceId(),
      userId: session.user.id,
    });
  }
  await callAuth(async () => auth.api.signOut({ headers: await headers() }));
  (await cookies()).delete(CSRF_COOKIE);
}

export interface Workspace {
  kind: "shop" | "platform";
  id: string;
  name: string;
  role?: "OWNER" | "STAFF";
}

/** Workspaces backed by an active grant only (spec p.2; ADR-017). Never from browser state. */
export async function workspacesOf(actor: Actor): Promise<Workspace[]> {
  if (actor.kind !== "user") return [];
  const shops = await repo.shopNames(db, [...actor.shops.keys()]);
  const items: Workspace[] = shops.map((s) => ({
    kind: "shop",
    id: s.id,
    name: s.name,
    role: actor.shops.get(s.id)?.role,
  }));
  if (can(actor, { scope: "platform", grant: "overview" }))
    items.push({ kind: "platform", id: "admin", name: "Admin" });
  return items;
}

/** A014: the caller's own account summary. Counts are scoped to this user only. */
export async function me() {
  const { actor } = await requireSelf(identityPolicy.openAccount);
  const profile = await repo.profileOf(db, actor.userId);
  if (!profile) throw notFound();
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    locale: profile.locale,
    verified: profile.emailVerified,
    twoFactor: profile.twoFactorEnabled,
    version: profile.version,
    privacy: profile.privacyRequests,
    workspaces: await workspacesOf(actor),
    orders: profile._count.purchases,
    saved: profile._count.wishlist,
    unread: profile._count.notices,
  };
}

/** A015: name and language only; an injected role or state is not part of the schema (B01). */
export async function updateProfile(input: z.output<typeof profileForm>) {
  const { actor } = await requireSelf(identityPolicy.saveProfile);
  const trace = await traceId();
  return db.$transaction(async (tx) => {
    const before = await repo.profileOf(tx, actor.userId);
    if (!before) throw notFound();
    const version = await repo.updateOwnProfile(tx, actor.userId, input.version, {
      name: input.name,
      locale: input.locale,
    });
    if (version === null) throw conflict();
    await writeAudit(
      tx,
      { actor, traceId: trace },
      {
        scope: "self",
        resource: "User",
        resourceId: actor.userId,
        action: "PROFILE_UPDATE",
        before: { name: before.name, locale: before.locale },
        after: { name: input.name, locale: input.locale },
      },
    );
    return { id: actor.userId, version };
  });
}

/** A017: password change. Other sessions are revoked and the user is told by email. */
export async function changePassword(input: z.output<typeof changePasswordForm>) {
  await requireSelf(identityPolicy.manageSecurity);
  await callAuth(async () =>
    auth.api.changePassword({
      body: { currentPassword: input.currentPassword, newPassword: input.newPassword, revokeOtherSessions: true },
      headers: await headers(),
    }),
  );
}

/** A018: devices and expiry, never token values; recent security events for this account only. */
export async function listSessions() {
  const { actor, session } = await requireSelf(identityPolicy.viewSessions);
  const now = new Date();
  const [items, events] = await Promise.all([
    repo.listOwnSessions(db, actor.userId, now),
    repo.recentSecurityEvents(db, actor.userId),
  ]);
  return {
    items: items.map((i) => ({
      id: i.id,
      current: i.id === session.session.id,
      created: i.createdAt,
      lastActive: i.updatedAt,
      expires: i.expires,
      device: i.userAgent ?? null,
      mfa: hasMfa(i.assurance),
    })),
    events,
  };
}

/** A019: another user's session id gives 404, never 403, so ids cannot be probed (T01). */
export async function revokeSession(sessionId: string) {
  const { actor } = await requireSelf(identityPolicy.revokeSession);
  if (!(await repo.deleteOwnSession(db, actor.userId, sessionId))) throw notFound();
  await writeSecurityEvent(db, {
    kind: "SESSION_REVOKED",
    outcome: "success",
    traceId: await traceId(),
    userId: actor.userId,
  });
  return { revoked: true };
}
