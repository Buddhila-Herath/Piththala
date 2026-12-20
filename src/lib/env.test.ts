import { afterEach, describe, expect, it, vi } from "vitest";

const base = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  BETTER_AUTH_SECRET: "x".repeat(40),
};

describe("env validation (P29 misconfiguration)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function load(vars: Record<string, string>) {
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
});
