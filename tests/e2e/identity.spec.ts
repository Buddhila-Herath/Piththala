import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { linkIn, mailFor, waitForMail } from "../support/mail";

const openapi = JSON.parse(readFileSync("docs/contracts/openapi.json", "utf8"));

/**
 * M2 Phase 3 identity journeys against the standalone server (A010–A019; ADR-013, ADR-014, ADR-016).
 * Every account is new and fictional (`.invalid`), so the suite runs on the empty and seeded fixtures
 * alike. Mail is read from the capture sink (MAIL_TRANSPORT=capture; tests/support/mail.ts).
 *
 * API-only checks run once (desktop Chromium); the browser journey runs in every project.
 */
const appOrigin = () => new URL(process.env.APP_URL ?? "http://localhost:3000").origin;
const PASSWORD = "copper lantern river dawn";
const NEW_PASSWORD = "tamarind kettle seven hills";

const uniqueEmail = (tag: string) =>
  `${tag}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}@example.invalid`;

/**
 * An API client with its own cookie jar that sends the app's origin, as same-origin script would.
 * The e2e server runs behind a "trusted proxy" (TRUST_PROXY=true, as deployed), so each client gets
 * its own documentation-range address and its own per-client rate-limit bucket (03 S04, B04).
 */
async function client(baseURL: string): Promise<APIRequestContext> {
  const address = `198.51.100.${1 + Math.floor(Math.random() * 254)}, 203.0.113.${1 + Math.floor(Math.random() * 254)}`;
  return playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: { origin: appOrigin(), "x-forwarded-for": address },
  });
}

async function csrfOf(api: APIRequestContext): Promise<string> {
  const cookie = (await api.storageState()).cookies.find((c) => c.name === "piththala-csrf");
  if (!cookie) throw new Error("No API CSRF cookie; call GET /api/v1/me first");
  return cookie.value;
}

async function registerViaApi(api: APIRequestContext, email: string, password = PASSWORD) {
  return api.post("/api/v1/auth/register", { data: { name: "Test Buyer", email, password, locale: "en" } });
}

/** Opens the confirmation link from the captured mail and confirms it with the button (POST). */
async function confirmEmail(page: Page, email: string) {
  const [mail] = await waitForMail(email, "/verify-email?token=");
  expect(mail, `verification mail for ${email}`).toBeTruthy();
  const link = linkIn(mail, "/verify-email?token=");
  await page.goto(link.pathname + link.search);
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page).toHaveURL(/\/en\/account$/);
}

/** A verified account, returned with an API client that is signed in and holds the CSRF token. */
async function verifiedUser(page: Page, baseURL: string, tag: string) {
  const email = uniqueEmail(tag);
  const api = await client(baseURL);
  expect((await registerViaApi(api, email)).status()).toBe(202);
  await confirmEmail(page, email);
  const start = await api.post("/api/v1/auth/start", { data: { email, password: PASSWORD } });
  expect(start.status()).toBe(200);
  const me = await api.get("/api/v1/me");
  expect(me.status()).toBe(200);
  return { email, api, me: (await me.json()) as { id: string; version: number; name: string } };
}

test.describe("identity API (A010–A019)", () => {
  test.skip(({ browserName, isMobile }) => browserName !== "chromium" || isMobile, "API checks run once");

  test("ADR-013/A010: a duplicate registration looks exactly like a new one", async ({ baseURL }) => {
    const api = await client(baseURL!);
    const email = uniqueEmail("dup");
    const first = await registerViaApi(api, email);
    const second = await registerViaApi(api, email);
    expect([first.status(), second.status()]).toEqual([202, 202]);
    expect(await second.json()).toEqual(await first.json());
    // The owner of the address learns about the second attempt by email instead of the caller.
    expect(await waitForMail(email, "/login")).not.toHaveLength(0);
    expect((await mailFor(email)).length).toBeGreaterThanOrEqual(2);
  });

  test("D4/A02: common and breached passwords are refused with a field error", async ({ baseURL }) => {
    const api = await client(baseURL!);
    for (const password of ["password1234", "Qwertyuiop", "short"]) {
      const res = await registerViaApi(api, uniqueEmail("weak"), password);
      expect(res.status(), password).toBe(422);
      const body = await res.json();
      expect(res.headers()["content-type"]).toContain("application/problem+json");
      expect(
        body.errors.map((e: { field: string }) => e.field),
        password,
      ).toContain("password");
    }
  });

  test("B01/FORM09: malformed bodies are a 422 problem, never a 500", async ({ baseURL }) => {
    const api = await client(baseURL!);
    const notJson = await api.post("/api/v1/auth/register", {
      headers: { "content-type": "text/plain" },
      data: "name=x",
    });
    expect(notJson.status()).toBe(422);
    const broken = await api.post("/api/v1/auth/start", {
      headers: { "content-type": "application/json" },
      data: "{not json",
    });
    expect(broken.status()).toBe(422);
    expect((await broken.json()).code).toBe("VALIDATION");
  });

  test("A013: recovery answers the same for known and unknown addresses", async ({ baseURL }) => {
    const api = await client(baseURL!);
    const known = uniqueEmail("known");
    expect((await registerViaApi(api, known)).status()).toBe(202);
    const a = await api.post("/api/v1/auth/recover", { data: { email: known } });
    const b = await api.post("/api/v1/auth/recover", { data: { email: uniqueEmail("nobody") } });
    expect([a.status(), b.status()]).toEqual([202, 202]);
    expect(await a.json()).toEqual(await b.json());
  });

  test("A011: an unverified account cannot sign in and is sent a fresh link", async ({ baseURL }) => {
    const api = await client(baseURL!);
    const email = uniqueEmail("unverified");
    await registerViaApi(api, email);
    await waitForMail(email, "/verify-email?token=");
    const before = (await mailFor(email)).length;
    // Tokens carry a whole-second issue time and mail is deduplicated per token: step past it.
    await new Promise((r) => setTimeout(r, 1100));
    const res = await api.post("/api/v1/auth/start", { data: { email, password: PASSWORD } });
    expect(res.status()).toBe(403);
    expect((await res.json()).messageKey).toBe("errors.emailNotVerified");
    await expect.poll(async () => (await mailFor(email)).length).toBeGreaterThan(before);
  });

  test("A011/ERR03: a wrong password and an unknown account get the same 401", async ({ baseURL }) => {
    const api = await client(baseURL!);
    const email = uniqueEmail("wrongpw");
    await registerViaApi(api, email);
    const wrong = await api.post("/api/v1/auth/start", { data: { email, password: "not the password at all" } });
    const unknown = await api.post("/api/v1/auth/start", {
      data: { email: uniqueEmail("ghost"), password: "not the password at all" },
    });
    expect([wrong.status(), unknown.status()]).toEqual([401, 401]);
    const strip = (b: { traceId?: string }) => ({ ...b, traceId: undefined });
    expect(strip(await wrong.json())).toEqual(strip(await unknown.json()));
  });

  test("P14/A03: repeated failed sign-ins for one account are throttled", async ({ baseURL }) => {
    const api = await client(baseURL!);
    const email = uniqueEmail("throttle");
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await api.post("/api/v1/auth/start", { data: { email, password: `wrong password ${i}` } });
      statuses.push(res.status());
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
    // A different account is unaffected by that address's counter.
    const other = await api.post("/api/v1/auth/start", {
      data: { email: uniqueEmail("other"), password: "wrong password" },
    });
    expect(other.status()).toBe(401);
  });

  test("A014/A015/A016: own profile with CSRF, optimistic concurrency and sign-out", async ({ page, baseURL }) => {
    const { api, me } = await verifiedUser(page, baseURL!, "profile");
    const csrf = await csrfOf(api);
    const patch = (data: object, headers: Record<string, string> = { "x-csrf-token": csrf }) =>
      api.patch("/api/v1/me", { data, headers });

    expect((await patch({ name: "Renamed", locale: "si", version: me.version }, {})).status()).toBe(403);
    expect(
      (await patch({ name: "Renamed", locale: "si", version: me.version }, { "x-csrf-token": "x" })).status(),
    ).toBe(403);
    // B01: a smuggled role or state is not part of the schema and changes nothing.
    const ok = await patch({ name: "Renamed", locale: "si", version: me.version, role: "ROOT", state: "ACTIVE" });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).version).toBe(me.version + 1);
    const stale = await patch({ name: "Stale write", locale: "en", version: me.version });
    expect(stale.status()).toBe(409);
    const after = await (await api.get("/api/v1/me")).json();
    expect([after.name, after.locale]).toEqual(["Renamed", "si"]);
    expect(after.workspaces).toEqual([]);
    // 06 API10: the live body has exactly the documented fields.
    expect(Object.keys(after).sort()).toEqual([...openapi.components.schemas.Me.required].sort());

    expect((await api.post("/api/v1/auth/logout", { headers: { "x-csrf-token": "x" } })).status()).toBe(403);
    expect((await api.post("/api/v1/auth/logout", { headers: { "x-csrf-token": csrf } })).status()).toBe(200);
    expect((await api.get("/api/v1/me")).status()).toBe(401);
    expect((await api.post("/api/v1/auth/logout")).status()).toBe(401);
  });

  test("A018/A019/T01: sessions list is own-only; another user's session cannot be revoked", async ({
    page,
    baseURL,
  }) => {
    const alice = await verifiedUser(page, baseURL!, "alice");
    await page.context().clearCookies();
    const bob = await verifiedUser(page, baseURL!, "bob");
    const aliceSessions = (await (await alice.api.get("/api/v1/me/sessions")).json()).items as {
      id: string;
      current: boolean;
    }[];
    const bobSessions = (await (await bob.api.get("/api/v1/me/sessions")).json()).items as {
      id: string;
      current: boolean;
    }[];
    expect(aliceSessions.some((s) => s.current)).toBe(true);
    expect(JSON.stringify(aliceSessions)).not.toMatch(/token/i);
    const aliceIds = new Set(aliceSessions.map((s) => s.id));
    expect(bobSessions.some((s) => aliceIds.has(s.id))).toBe(false);

    const aliceCurrent = aliceSessions.find((s) => s.current)!.id;
    const bobCsrf = await csrfOf(bob.api);
    const probe = (id: string) =>
      bob.api.post(`/api/v1/me/sessions/${id}/revoke`, { headers: { "x-csrf-token": bobCsrf } });
    expect((await probe(aliceCurrent)).status()).toBe(404);
    expect((await probe("00000000-0000-4000-8000-000000000000")).status()).toBe(404);
    expect((await probe("not-a-uuid")).status()).toBe(404);
    expect((await alice.api.get("/api/v1/me")).status()).toBe(200); // still signed in

    // A019: revoking one's own other session ends it (session revocation, requirement 5).
    const second = await client(baseURL!);
    expect(
      (await second.post("/api/v1/auth/start", { data: { email: alice.email, password: PASSWORD } })).status(),
    ).toBe(200);
    const list = (await (await alice.api.get("/api/v1/me/sessions")).json()).items as {
      id: string;
      current: boolean;
    }[];
    const other = list.find((s) => !s.current)!;
    const aliceCsrf = await csrfOf(alice.api);
    const revoke = await alice.api.post(`/api/v1/me/sessions/${other.id}/revoke`, {
      headers: { "x-csrf-token": aliceCsrf },
    });
    expect(revoke.status()).toBe(200);
    expect((await second.get("/api/v1/me")).status()).toBe(401);
  });

  test("A03/T04: a reset link works once and signs out every session", async ({ page, baseURL }) => {
    const { email, api } = await verifiedUser(page, baseURL!, "reset");
    await page.context().clearCookies();
    expect((await api.post("/api/v1/auth/recover", { data: { email } })).status()).toBe(202);
    const [mail] = await waitForMail(email, "/reset-password?token=");
    const link = linkIn(mail, "/reset-password?token=");

    const useLink = async () => {
      await page.goto(link.pathname + link.search);
      await page.getByLabel(/^New password\b/).fill(NEW_PASSWORD);
      await page.getByLabel(/^Confirm new password\b/).fill(NEW_PASSWORD);
      await page.getByRole("button", { name: "Save new password" }).click();
    };
    await useLink();
    await expect(page.getByRole("heading", { name: "Password changed" })).toBeVisible();
    expect((await api.get("/api/v1/me")).status()).toBe(401); // old session revoked

    await useLink();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Password changed" })).toHaveCount(0);

    const fresh = await client(baseURL!);
    expect((await fresh.post("/api/v1/auth/start", { data: { email, password: PASSWORD } })).status()).toBe(401);
    expect((await fresh.post("/api/v1/auth/start", { data: { email, password: NEW_PASSWORD } })).status()).toBe(200);
  });

  test("P11: sign-in only returns internal paths", async ({ page, baseURL }) => {
    const { email } = await verifiedUser(page, baseURL!, "returnpath");
    const api = await client(baseURL!);
    for (const returnPath of ["https://evil.example/", "//evil.example", "/\\evil.example"]) {
      const res = await api.post("/api/v1/auth/start", { data: { email, password: PASSWORD, returnPath } });
      if (res.status() === 200) expect((await res.json()).redirect, returnPath).toBe("/account");
      else expect(res.status(), returnPath).toBe(422);
    }
    const ok = await api.post("/api/v1/auth/start", {
      data: { email, password: PASSWORD, returnPath: "/en/account/security" },
    });
    expect((await ok.json()).redirect).toBe("/account/security");
  });

  test("ADR-013: Better Auth's own HTTP endpoints are closed", async ({ request }) => {
    const origin = { origin: appOrigin() };
    expect((await request.get("/api/auth/verify-email?token=abc")).status()).toBe(404);
    expect((await request.get("/api/auth/get-session")).status()).toBe(404);
    const signUp = await request.post("/api/auth/sign-up/email", {
      headers: origin,
      data: { name: "x", email: uniqueEmail("direct"), password: PASSWORD },
    });
    expect(signUp.status()).toBe(404);
    expect((await request.post("/api/auth/sign-in/email", { headers: origin, data: {} })).status()).toBe(404);
  });
});

test.describe("identity pages", () => {
  test("A010–A016 journey: register, confirm, profile, security page, sign out", async ({ page, baseURL }) => {
    const email = uniqueEmail("journey");
    await page.goto("/en/register");
    await page.getByLabel("Full name").fill("Journey Buyer");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel(/^Password\b/).fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

    await confirmEmail(page, email);
    await expect(page.getByRole("heading", { level: 1, name: "Your account" })).toBeVisible();
    await page.getByLabel("Full name").fill("Journey Renamed");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Your changes were saved.")).toBeVisible();

    await page.goto("/en/account/security");
    await expect(page.getByRole("heading", { level: 1, name: "Security" })).toBeVisible();
    await expect(page.getByText("This device")).toBeVisible();
    await expect(page.getByText("Email confirmed")).toBeVisible();

    await page.goto("/en/account");
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expect(page).not.toHaveURL(/\/account/);
    const res = await page.goto("/en/account");
    expect(res?.status()).toBe(401);

    // Sign back in through the form, landing on the requested page.
    await page.goto("/en/login?next=/en/account/security");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel(/^Password\b/).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page).toHaveURL(/\/en\/account\/security$/);
    expect(baseURL).toBeTruthy();
  });

  test("a wrong password shows one summary error and keeps the email", async ({ page }) => {
    await page.goto("/en/login");
    const email = uniqueEmail("formerr");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel(/^Password\b/).fill("definitely wrong password");
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue(email);
  });

  test("signed-in visitors skip the sign-in and register pages", async ({ page, baseURL }) => {
    test.skip(!baseURL);
    await verifiedUser(page, baseURL!, "redirect");
    await page.goto("/en/login");
    await expect(page).toHaveURL(/\/en\/account$/);
    await page.goto("/en/register");
    await expect(page).toHaveURL(/\/en\/account$/);
  });
});
