import { afterEach, describe, expect, it, vi } from "vitest";

// Variables these tests reason about are blanked (env() reads blank as unset), so the runner's own
// environment, such as CI's DEPLOYMENT_ENV=test, can never decide an outcome.
const cleared = Object.fromEntries(
  [
    "APP_URL",
    "DEPLOYMENT_ENV",
    "MAIL_TRANSPORT",
    "RESEND_API_KEY",
    "EVIDENCE_STORAGE",
    "PLATFORM_CONSOLE_ENABLED",
    "DEMO_ACCESS",
    "R2_PUBLIC_URL",
    "SENTRY_DSN",
  ].map((k) => [k, ""]),
);

const base = {
  ...cleared,
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  BETTER_AUTH_SECRET: "x".repeat(40),
};

describe("env validation (P29 misconfiguration)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function load(vars: Record<string, string>) {
    vi.unstubAllEnvs();
    vi.resetModules(); // env() caches per module instance
    for (const [k, v] of Object.entries({ ...base, ...vars })) vi.stubEnv(k, v);
    const { env } = await import("./env");
    return env();
  }

  it("treats blank optional values from .env.example as unset", async () => {
    const e = await load({ R2_PUBLIC_URL: "", SENTRY_DSN: "  " });
    expect(e.R2_PUBLIC_URL).toBeUndefined();
    expect(e.SENTRY_DSN).toBeUndefined();
  });

  it("rejects a malformed URL and never echoes its value", async () => {
    await expect(load({ SENTRY_DSN: "not a url secret-marker" })).rejects.toThrow(/SENTRY_DSN/);
    await expect(load({ SENTRY_DSN: "not a url secret-marker" })).rejects.not.toThrow(/secret-marker/);
  });

  it("refuses demo access in production", async () => {
    await expect(load({ NODE_ENV: "production", DEMO_ACCESS: "true" })).rejects.toThrow(/DEMO_ACCESS/);
  });

  it("treats an unset DEPLOYMENT_ENV on a production build as production (X27)", async () => {
    await expect(load({ NODE_ENV: "production" })).rejects.toThrow(/MAIL_TRANSPORT must be resend/);
    await expect(load({ NODE_ENV: "production", MAIL_TRANSPORT: "capture" })).rejects.toThrow(/resend/);
  });

  it("allows DEPLOYMENT_ENV=test only on a loopback APP_URL (X27)", async () => {
    const e = await load({ NODE_ENV: "production", DEPLOYMENT_ENV: "test", MAIL_TRANSPORT: "capture" });
    expect(e.DEPLOYMENT_ENV).toBe("test");
    await expect(
      load({ NODE_ENV: "production", DEPLOYMENT_ENV: "test", APP_URL: "https://piththala.example" }),
    ).rejects.toThrow(/loopback/);
    // A production build cannot dodge the production checks by calling itself "development" either.
    await expect(
      load({ NODE_ENV: "production", DEPLOYMENT_ENV: "development", APP_URL: "https://piththala.example" }),
    ).rejects.toThrow(/loopback/);
  });

  it("requires private R2 evidence storage and a Resend key in production", async () => {
    const prod = { NODE_ENV: "production", DEPLOYMENT_ENV: "production", MAIL_TRANSPORT: "resend" };
    await expect(load(prod)).rejects.toThrow(/RESEND_API_KEY/);
    await expect(load({ ...prod, RESEND_API_KEY: "re_test_marker" })).rejects.toThrow(/EVIDENCE_STORAGE/);
  });

  it("keeps the platform console disabled unless explicitly enabled (ADR-020)", async () => {
    expect((await load({})).PLATFORM_CONSOLE_ENABLED).toBe(false);
    expect((await load({ PLATFORM_CONSOLE_ENABLED: "true" })).PLATFORM_CONSOLE_ENABLED).toBe(true);
  });
});
