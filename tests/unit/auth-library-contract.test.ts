/**
 * Better Auth library contract (M2 Phase 1 spikes; ADR-013, ADR-014, ADR-015).
 *
 * These tests pin the library behaviour the M2 design relies on, using an in-memory adapter so they
 * run without a database. If an upgrade changes any of it, these fail before the app silently
 * loses a control. They exercise the library, not Piththala's own configuration (which is tested
 * with the real database from Phase 3 on).
 */
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { describe, expect, it } from "vitest";
import { secretFromUri, totp } from "../support/totp";

type Store = Record<string, Record<string, unknown>[]>;

function setup(opts: { requireEmailVerification: boolean }) {
  const store: Store = { user: [], session: [], account: [], verification: [], twoFactor: [] };
  const existingSignUps: string[] = [];
  const hookEvents: { path: string; hasNewSession: boolean; hasSession: boolean }[] = [];
  const auth = betterAuth({
    secret: "contract-test-secret-0123456789abcdef0123456789",
    baseURL: "http://localhost:3000",
    database: memoryAdapter(store),
    rateLimit: { enabled: false },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: opts.requireEmailVerification,
      onExistingUserSignUp: async ({ user }) => {
        existingSignUps.push(user.email);
      },
      sendResetPassword: async () => {},
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path?.startsWith("/two-factor/verify")) {
          hookEvents.push({
            path: ctx.path,
            hasNewSession: Boolean(ctx.context.newSession),
            hasSession: Boolean(ctx.context.session),
          });
        }
      }),
    },
    plugins: [twoFactor({ issuer: "Piththala test" })],
  });
  return { auth, store, existingSignUps, hookEvents };
}

/** The enable endpoint returns a TOTP enrolment unless only email OTP is configured (not used here). */
function totpEnrolment(res: { method: "otp" } | { method: "totp"; totpURI: string; backupCodes: string[] }) {
  if (res.method !== "totp") throw new Error("expected a TOTP enrolment");
  return res;
}

const cookieHeader = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");

async function signUpVerified(auth: ReturnType<typeof setup>["auth"], store: Store, email: string) {
  await auth.api.signUpEmail({ body: { email, password: "correct horse battery 9", name: "Test" } });
  const user = store.user.find((u) => u.email === email)!;
  user.emailVerified = true;
  return user;
}

describe("ADR-013 registration and recovery do not disclose accounts (A010, A013, 03 A03)", () => {
  it("with email verification required, a duplicate sign-up looks like a new one and triggers the existing-user hook", async () => {
    const { auth, existingSignUps } = setup({ requireEmailVerification: true });
    const body = { email: "dup@example.test", password: "correct horse battery 9", name: "A" };
    const first = await auth.api.signUpEmail({ body, asResponse: true });
    const second = await auth.api.signUpEmail({ body: { ...body, name: "B" }, asResponse: true });
    expect(second.status).toBe(first.status);
    expect(Object.keys(await second.json()).sort()).toEqual(Object.keys(await first.json()).sort());
    expect(existingSignUps).toEqual(["dup@example.test"]);
  });

  it("without email verification required, a duplicate sign-up is rejected, which is why ADR-013 requires verification everywhere", async () => {
    const { auth } = setup({ requireEmailVerification: false });
    const body = { email: "dup2@example.test", password: "correct horse battery 9", name: "A" };
    await auth.api.signUpEmail({ body });
    const second = await auth.api.signUpEmail({ body, asResponse: true });
    expect(second.status).toBe(422);
  });

  it("a reset request for an unknown email gets the same response as for a known one", async () => {
    const { auth, store } = setup({ requireEmailVerification: true });
    await signUpVerified(auth, store, "known@example.test");
    const known = await auth.api.requestPasswordReset({ body: { email: "known@example.test" }, asResponse: true });
    const unknown = await auth.api.requestPasswordReset({ body: { email: "nobody@example.test" }, asResponse: true });
    expect(unknown.status).toBe(known.status);
    expect(await unknown.json()).toEqual(await known.json());
  });
});

describe("ADR-014/015 two-factor sign-in rotates the session and the challenge is single-use (03 A04, P15)", () => {
  it("enrolment, challenge, verification, replay and step-up behave as the design assumes", async () => {
    const { auth, store, hookEvents } = setup({ requireEmailVerification: true });
    const password = "correct horse battery 9";
    await signUpVerified(auth, store, "mfa@example.test");

    // Password sign-in, then enrol TOTP on that session.
    const signIn = await auth.api.signInEmail({
      body: { email: "mfa@example.test", password },
      asResponse: true,
    });
    const passwordCookie = cookieHeader(signIn);
    const enabled = totpEnrolment(
      await auth.api.enableTwoFactor({
        body: { password },
        headers: new Headers({ cookie: passwordCookie }),
      }),
    );
    const secret = secretFromUri(enabled.totpURI);
    expect(enabled.backupCodes.length).toBeGreaterThan(0);
    const enrol = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie: passwordCookie }),
      asResponse: true,
    });
    expect(enrol.status).toBe(200);
    expect(store.user.find((u) => u.email === "mfa@example.test")!.twoFactorEnabled).toBe(true);

    // New sign-in: password alone yields a challenge, not a session.
    const challenge = await auth.api.signInEmail({
      body: { email: "mfa@example.test", password },
      asResponse: true,
    });
    const challengeBody = await challenge.json();
    expect(challengeBody.twoFactorRedirect).toBe(true);
    const challengeCookie = cookieHeader(challenge);
    expect(challengeCookie).toContain("two_factor");
    expect(challengeCookie).not.toMatch(/session_token=/);

    const sessionsBefore = store.session.length;
    const verified = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie: challengeCookie }),
      asResponse: true,
    });
    expect(verified.status).toBe(200);
    const mfaCookie = cookieHeader(verified);
    expect(mfaCookie).toMatch(/session_token=/);
    expect(store.session.length).toBe(sessionsBefore + 1); // a fresh session, not an upgrade of an old one

    // The challenge cookie cannot be replayed.
    const replay = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie: challengeCookie }),
      asResponse: true,
    });
    expect(replay.status).toBe(401);

    // Step-up on an existing session reuses that session.
    const stepUp = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie: mfaCookie }),
      asResponse: true,
    });
    expect(stepUp.status).toBe(200);
    expect(cookieHeader(stepUp)).not.toMatch(/session_token=/);

    // After hooks see the verification path with a session to mark assurance on (ADR-014).
    expect(hookEvents.some((e) => e.path === "/two-factor/verify-totp" && e.hasNewSession)).toBe(true);
    expect(hookEvents.some((e) => e.path === "/two-factor/verify-totp" && e.hasSession)).toBe(true);
  });

  it("failed step-up codes on an existing session are not counted by the plugin, so ADR-015 adds its own throttle", async () => {
    const { auth, store } = setup({ requireEmailVerification: true });
    const password = "correct horse battery 9";
    await signUpVerified(auth, store, "lock@example.test");
    const signIn = await auth.api.signInEmail({ body: { email: "lock@example.test", password }, asResponse: true });
    const cookie = cookieHeader(signIn);
    const enabled = totpEnrolment(
      await auth.api.enableTwoFactor({ body: { password }, headers: new Headers({ cookie }) }),
    );
    const secret = secretFromUri(enabled.totpURI);
    // Enrolment replaces the session; continue with the replacement cookie.
    const enrol = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie }),
      asResponse: true,
    });
    const session = cookieHeader(enrol) || cookie;
    // Prove this is the existing-session (step-up) path: a correct code succeeds without a new session.
    const ok = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie: session }),
      asResponse: true,
    });
    expect(ok.status).toBe(200);
    const wrong = totp(secret) === "000000" ? "111111" : "000000";
    for (let i = 0; i < 12; i++) {
      const res = await auth.api.verifyTOTP({
        body: { code: wrong },
        headers: new Headers({ cookie: session }),
        asResponse: true,
      });
      expect(res.status).toBe(401);
    }
    // Still not locked: a correct code is accepted after 12 failures, beyond the plugin's sign-in limit of 10.
    const after = await auth.api.verifyTOTP({
      body: { code: totp(secret) },
      headers: new Headers({ cookie: session }),
      asResponse: true,
    });
    expect(after.status).toBe(200);
    const row = store.twoFactor.find((t) => t.userId === store.user.find((u) => u.email === "lock@example.test")!.id)!;
    expect(Number(row.failedVerificationCount ?? 0)).toBe(0);
  });
});

describe("ADR-013/019 hooks Piththala relies on for policy, throttling and suspension (M2 Phase 3)", () => {
  function hooked() {
    const store: Store = { user: [], session: [], account: [], verification: [] };
    const signIns: { failed: boolean; userId: string | null }[] = [];
    const auth = betterAuth({
      secret: "contract-test-secret-0123456789abcdef0123456789",
      baseURL: "http://localhost:3000",
      database: memoryAdapter(store),
      rateLimit: { enabled: false },
      emailAndPassword: { enabled: true, requireEmailVerification: true },
      databaseHooks: {
        session: {
          create: {
            before: async (session) => {
              const user = store.user.find((u) => u.id === session.userId);
              if (user?.state === "SUSPENDED") throw new APIError("FORBIDDEN", { message: "ACCOUNT_SUSPENDED" });
            },
          },
        },
      },
      user: { additionalFields: { state: { type: "string", defaultValue: "ACTIVE", input: false } } },
      hooks: {
        before: createAuthMiddleware(async (ctx) => {
          if (ctx.path === "/sign-up/email" && String(ctx.body?.password).includes("blocked")) {
            throw new APIError("BAD_REQUEST", { message: "PASSWORD_COMMON", code: "PASSWORD_COMMON" });
          }
        }),
        after: createAuthMiddleware(async (ctx) => {
          if (ctx.path !== "/sign-in/email") return;
          signIns.push({
            failed: ctx.context.returned instanceof APIError,
            userId: ctx.context.newSession?.user.id ?? null,
          });
        }),
      },
    });
    return { auth, store, signIns };
  }

  it("a before hook can refuse a sign-up before any account is created (HTTP 400; server calls reject)", async () => {
    const { auth, store } = hooked();
    const body = { email: "p@example.test", password: "blocked password 1", name: "P" };
    await expect(auth.api.signUpEmail({ body })).rejects.toMatchObject({
      statusCode: 400,
      body: { code: "PASSWORD_COMMON" },
    });
    const http = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify(body),
      }),
    );
    expect(http.status).toBe(400);
    expect(store.user).toHaveLength(0);
  });

  it("an after hook sees failed sign-ins as APIError and successful ones with the new session", async () => {
    const { auth, store, signIns } = hooked();
    await auth.api.signUpEmail({ body: { email: "s@example.test", password: "correct horse battery 9", name: "S" } });
    store.user[0].emailVerified = true;
    await auth.api.signInEmail({ body: { email: "s@example.test", password: "wrong password 123" }, asResponse: true });
    await auth.api.signInEmail({
      body: { email: "s@example.test", password: "correct horse battery 9" },
      asResponse: true,
    });
    expect(signIns).toEqual([
      { failed: true, userId: null },
      { failed: false, userId: store.user[0].id },
    ]);
  });

  it("an unverified account cannot sign in, even with the right password", async () => {
    const { auth } = hooked();
    await auth.api.signUpEmail({ body: { email: "u@example.test", password: "correct horse battery 9", name: "U" } });
    const res = await auth.api.signInEmail({
      body: { email: "u@example.test", password: "correct horse battery 9" },
      asResponse: true,
    });
    expect(res.status).toBe(403);
  });

  it("a session-create hook blocks sign-in for a suspended account and no session is stored", async () => {
    const { auth, store } = hooked();
    await auth.api.signUpEmail({ body: { email: "x@example.test", password: "correct horse battery 9", name: "X" } });
    Object.assign(store.user[0], { emailVerified: true, state: "SUSPENDED" });
    const res = await auth.api.signInEmail({
      body: { email: "x@example.test", password: "correct horse battery 9" },
      asResponse: true,
    });
    expect(res.status).toBe(403);
    expect(store.session).toHaveLength(0);
  });
});
