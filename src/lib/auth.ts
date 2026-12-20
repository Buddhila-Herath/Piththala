import "server-only";
import { createHash } from "node:crypto";
import { betterAuth, type User } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { LOCALES } from "@/lib/domain/values";
import { writeSecurityEvent, type SecurityEventKind, type SecurityOutcome } from "@/lib/audit";
import { enqueueMail } from "@/integrations/mail/outbox";
import type { MailData, MailTemplate } from "@/integrations/mail/templates";
import { drainAfterResponse } from "@/lib/outbox-runner";
import { subjectDigest } from "@/lib/security/keys";
import { hashPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/security/password";
import { passwordProblem } from "@/lib/security/password-policy";
import { hitShared, peekShared, resetShared } from "@/lib/security/shared-limit";
import { SESSION_LIMITS } from "@/lib/authz/session-policy";
import { traceIdFrom } from "@/lib/trace";
import { logger } from "@/lib/logger";

/**
 * Identity (spec p.11 "Identity lifecycle"; ADR-004, ADR-013, ADR-014, ADR-019). Better Auth owns
 * credentials, verification, reset and sessions; its tables map onto the spec's User / Identity /
 * Session models. Authorization (grants, memberships, ownership) stays in our own policy layer.
 *
 * The library's HTTP routes are closed (ADR-013 amendment); the app calls `auth.api` only. Controls
 * added here run for every such call, whichever route or Server Action makes it:
 * - Email verification in every environment, so duplicate sign-ups get the generic response (A010).
 * - Common and breached passwords refused at sign-up, reset and change (D4).
 * - Failed sign-ins throttled per account digest; a suspended account cannot get a session.
 * - Mail is written to the outbox and sent after the response (ADR-018), in the user's language.
 * - Security events for sign-in, failure, throttling, verification and password reset.
 */
const SESSION_REFRESH_AGE_S = 60 * 60 * 24;
/** Password-reset links expire after 30 minutes (03 A03). */
const RESET_TOKEN_TTL_S = 60 * 30;
/** Verification links expire after 24 hours. */
const VERIFY_TOKEN_TTL_S = 60 * 60 * 24;

const e = env();
const trustProxy = process.env.TRUST_PROXY === "true";

type LocalizedUser = User & { locale?: string | null };

const shortHash = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 24);
const traceOf = (headers?: Headers | null) => traceIdFrom(headers?.get("x-request-id"));
const localeOf = (user: LocalizedUser) =>
  (LOCALES as readonly string[]).includes(user.locale ?? "") ? user.locale! : "en";
const pageUrl = (user: LocalizedUser, path: string) => new URL(`/${localeOf(user)}${path}`, e.APP_URL).toString();

async function queueMail(user: LocalizedUser, template: MailTemplate, eventKey: string, data: MailData = {}) {
  await enqueueMail(db, {
    eventKey,
    to: user.email,
    locale: localeOf(user),
    template,
    data: { name: user.name, ...data },
  });
  try {
    drainAfterResponse();
  } catch {
    // Outside a request (scripts, tests): the outbox job delivers it.
  }
}

async function securityEvent(
  kind: SecurityEventKind,
  outcome: SecurityOutcome,
  headers: Headers | null | undefined,
  who: { userId?: string; email?: string },
) {
  try {
    await writeSecurityEvent(db, {
      kind,
      outcome,
      traceId: traceOf(headers),
      userId: who.userId ?? null,
      subjectDigest: who.email ? subjectDigest(e.BETTER_AUTH_SECRET, who.email) : null,
    });
  } catch (err) {
    // A failed event write must not change the auth outcome; it is logged for follow-up (03 O04).
    logger.error({ err, kind }, "security event write failed");
  }
}

const passwordError = (problem: string) =>
  new APIError("BAD_REQUEST", {
    message: problem === "passwordLength" ? "PASSWORD_LENGTH" : "PASSWORD_COMMON",
    code: problem === "passwordLength" ? "PASSWORD_LENGTH" : "PASSWORD_COMMON",
  });

const rateLimited = () => new APIError("TOO_MANY_REQUESTS", { message: "RATE_LIMITED", code: "RATE_LIMITED" });

const bodyOf = (ctx: { body?: unknown }) => (ctx.body ?? {}) as Record<string, unknown>;

export const auth = betterAuth({
  appName: "Piththala",
  baseURL: e.BETTER_AUTH_URL ?? e.APP_URL,
  secret: e.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  advanced: {
    database: { generateId: "uuid" },
    useSecureCookies: e.NODE_ENV === "production",
    // A04: HttpOnly, SameSite=Lax, Secure in production.
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: e.NODE_ENV === "production" },
    // S04: forwarded headers are client-controlled unless a trusted proxy overwrites them. Without one,
    // the library's limiter uses a shared bucket per path rather than a forgeable address.
    ipAddress: { ipAddressHeaders: trustProxy ? ["x-forwarded-for"] : [] },
  },
  // B03/P04: only our own origin may call auth endpoints with cookies.
  trustedOrigins: [e.APP_URL],
  user: {
    modelName: "user",
    additionalFields: {
      state: { type: "string", defaultValue: "ACTIVE", input: false },
      // The language chosen at registration; emails follow it (owner requirement 8).
      locale: { type: "string", defaultValue: "en", input: true, validator: { input: z.enum(LOCALES) } },
    },
  },
  account: {
    modelName: "identity",
    fields: { accountId: "subject", providerId: "provider" },
  },
  session: {
    modelName: "session",
    fields: { expiresAt: "expires" },
    // ADR-014: 7-day idle window; the 30-day and platform caps are enforced by currentActor().
    expiresIn: SESSION_LIMITS.ordinary.idleMs / 1000,
    updateAge: SESSION_REFRESH_AGE_S,
    additionalFields: {
      // Written only by the server after a verified second factor (ADR-014); never client input.
      assurance: { type: "string", defaultValue: "PASSWORD", input: false },
      assuredAt: { type: "date", required: false, input: false },
    },
  },
  verification: {
    modelName: "verification",
    fields: { expiresAt: "expires" },
  },
  emailAndPassword: {
    enabled: true,
    // ADR-013: required everywhere, so duplicate sign-ups get the same response as new ones.
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    // A02: Argon2id instead of the library default.
    password: { hash: hashPassword, verify: verifyPassword },
    // A03: reset tokens are short-lived and single-use, and every session is revoked after recovery.
    resetPasswordTokenExpiresIn: RESET_TOKEN_TTL_S,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      await queueMail(user, "resetPassword", `reset:${user.id}:${shortHash(token)}`, {
        url: pageUrl(user, `/reset-password?token=${encodeURIComponent(token)}`),
        minutes: RESET_TOKEN_TTL_S / 60,
      });
    },
    onPasswordReset: async ({ user }, request) => {
      await securityEvent("PASSWORD_RESET", "success", request?.headers, { userId: user.id });
      await queueMail(user, "passwordChanged", `password-reset:${user.id}:${Date.now()}`);
    },
    onExistingUserSignUp: async ({ user }) => {
      // At most one notice per account per hour, however often someone tries (A010).
      const hour = Math.floor(Date.now() / 3_600_000);
      await queueMail(user, "existingAccount", `existing:${user.id}:${hour}`, { url: pageUrl(user, "/login") });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // An unverified account signing in with the right password gets a fresh link instead of a dead end.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: VERIFY_TOKEN_TTL_S,
    sendVerificationEmail: async ({ user, token }) => {
      await queueMail(user, "verifyEmail", `verify:${user.id}:${shortHash(token)}`, {
        url: pageUrl(user, `/verify-email?token=${encodeURIComponent(token)}`),
        hours: VERIFY_TOKEN_TTL_S / 3600,
      });
    },
    afterEmailVerification: async (user, request) => {
      await securityEvent("EMAIL_VERIFIED", "success", request?.headers, { userId: user.id });
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Only real accounts: a duplicate sign-up creates nothing and records nothing here (A010).
        after: async (user) => {
          await securityEvent("SIGN_UP", "success", null, { userId: user.id });
        },
      },
    },
    session: {
      create: {
        // Suspended and archived accounts cannot obtain a session by any route (spec p.11).
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { state: true } });
          if (user?.state !== "ACTIVE") {
            throw new APIError("FORBIDDEN", { message: "ACCOUNT_NOT_ACTIVE", code: "ACCOUNT_NOT_ACTIVE" });
          }
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const body = bodyOf(ctx);
      switch (ctx.path) {
        case "/sign-up/email": {
          const problem = passwordProblem(body.password, { email: String(body.email ?? "") });
          if (problem) throw passwordError(problem);
          return;
        }
        case "/reset-password": {
          const problem = passwordProblem(body.newPassword);
          if (problem) throw passwordError(problem);
          return;
        }
        case "/change-password": {
          const problem = passwordProblem(body.newPassword, { email: ctx.context.session?.user.email });
          if (problem) throw passwordError(problem);
          // ADR-014: a password change always ends the account's other sessions, whoever calls it.
          return { context: { body: { ...body, revokeOtherSessions: true } } };
        }
        case "/sign-in/email": {
          // ADR-019: failed sign-ins per account; no permanent lockout, the window simply ends.
          const digest = subjectDigest(e.BETTER_AUTH_SECRET, String(body.email ?? ""));
          if (!(await peekShared(db, "signInAccount", digest)).allowed) {
            await securityEvent("RATE_LIMITED", "denied", ctx.headers, { email: String(body.email ?? "") });
            throw rateLimited();
          }
          return;
        }
        case "/request-password-reset":
        case "/send-verification-email": {
          // Keyed on the address supplied, so the limit says nothing about whether an account exists.
          const digest = subjectDigest(e.BETTER_AUTH_SECRET, String(body.email ?? ""));
          if (!(await hitShared(db, "recovery", digest)).allowed) throw rateLimited();
          if (ctx.path === "/request-password-reset") {
            await securityEvent("PASSWORD_RESET_REQUESTED", "success", ctx.headers, {
              email: String(body.email ?? ""),
            });
          }
          return;
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/change-password") {
        const user = ctx.context.session?.user as LocalizedUser | undefined;
        if (user && !(ctx.context.returned instanceof APIError)) {
          await securityEvent("PASSWORD_CHANGED", "success", ctx.headers, { userId: user.id });
          await queueMail(user, "passwordChanged", `password-change:${user.id}:${Date.now()}`);
        }
        return;
      }
      if (ctx.path !== "/sign-in/email") return;
      const email = String(bodyOf(ctx).email ?? "");
      const digest = subjectDigest(e.BETTER_AUTH_SECRET, email);
      const returned = ctx.context.returned;
      if (returned instanceof APIError) {
        if (returned.statusCode === 401) {
          await hitShared(db, "signInAccount", digest);
          const service = await hitShared(db, "signInService", "all");
          if (!service.allowed)
            logger.warn({ remaining: service.remaining }, "service-wide failed sign-ins above threshold");
        }
        await securityEvent("SIGN_IN_FAILED", "failure", ctx.headers, { email });
        return;
      }
      const userId = ctx.context.newSession?.user.id;
      if (userId) {
        await resetShared(db, "signInAccount", digest);
        await securityEvent("SIGN_IN", "success", ctx.headers, { userId });
      }
    }),
  },
  rateLimit: {
    // Library limiter (ADR-019), stored in PostgreSQL. It guards the library's HTTP routes, which are
    // closed (ADR-013 amendment); kept as a backstop should any route be reopened.
    enabled: true,
    storage: "database",
    modelName: "rateLimit",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 3600, max: 30 },
      "/request-password-reset": { window: 3600, max: 20 },
      "/send-verification-email": { window: 3600, max: 20 },
      "/reset-password": { window: 600, max: 20 },
      "/change-password": { window: 600, max: 20 },
      "/two-factor/*": { window: 60, max: 10 },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
