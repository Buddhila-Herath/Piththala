import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getMailer } from "@/integrations/mail";
import { hashPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/security/password";

/**
 * Identity (spec p.11 "Identity lifecycle", ADR-004). Better Auth owns sign-up, sign-in, email
 * verification, reset and sessions; its tables are mapped onto the spec's User / Identity / Session
 * models. Authorization (grants, memberships, ownership) stays in our own policy layer.
 *
 * Next milestone (2): MFA via the twoFactor plugin for platform staff, session revocation on grant
 * changes, throttling, and SecurityEvent auditing.
 */
/** Session lifetime (absolute) and refresh interval, in seconds (CODE05; 03 A04). */
const SESSION_MAX_AGE_S = 60 * 60 * 24 * 7;
const SESSION_REFRESH_AGE_S = 60 * 60 * 24;
/** Password-reset links expire after 30 minutes (03 A03). */
const RESET_TOKEN_TTL_S = 60 * 30;

const e = env();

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
  },
  // B03/P04: only our own origin may call auth endpoints with cookies.
  trustedOrigins: [e.APP_URL],
  user: {
    modelName: "user",
    additionalFields: {
      state: { type: "string", defaultValue: "ACTIVE", input: false },
      locale: { type: "string", defaultValue: "en", input: false },
    },
  },
  account: {
    modelName: "identity",
    fields: { accountId: "subject", providerId: "provider" },
  },
  session: {
    modelName: "session",
    fields: { expiresAt: "expires" },
    expiresIn: SESSION_MAX_AGE_S,
    updateAge: SESSION_REFRESH_AGE_S,
  },
  verification: {
    modelName: "verification",
    fields: { expiresAt: "expires" },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: e.NODE_ENV === "production",
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    // A02: Argon2id instead of the library default.
    password: { hash: hashPassword, verify: verifyPassword },
    // A03: reset tokens are short-lived and sessions are revoked after recovery.
    resetPasswordTokenExpiresIn: RESET_TOKEN_TTL_S,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await getMailer().send({
        to: user.email,
        subject: "Reset your Piththala password",
        text: `Use this link to choose a new password:\n\n${url}\n\nIf you did not ask for this, ignore this email.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await getMailer().send({
        to: user.email,
        subject: "Verify your Piththala email",
        text: `Confirm your email address:\n\n${url}`,
      });
    },
  },
  rateLimit: { enabled: true, window: 60, max: 30 },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
