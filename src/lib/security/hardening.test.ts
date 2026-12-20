import { describe, expect, it } from "vitest";
import { preferenceCookieOptions } from "@/lib/preferences";
import { clientKey, SHARED_CLIENT_KEY } from "./client-key";
import { hashPassword, verifyPassword } from "./password";

describe("03 S04/B04 rate-limit client key", () => {
  const forged = new Headers({ "x-forwarded-for": "203.0.113.7", "x-real-ip": "198.51.100.9" });

  it("ignores forwarding headers unless a trusted proxy is configured", () => {
    expect(clientKey(forged, false)).toBe(SHARED_CLIENT_KEY);
  });

  it("uses the first X-Forwarded-For hop behind a trusted proxy", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }), true)).toBe("203.0.113.7");
    expect(clientKey(new Headers({ "x-real-ip": "198.51.100.9" }), true)).toBe("198.51.100.9");
    expect(clientKey(new Headers(), true)).toBe(SHARED_CLIENT_KEY);
  });
});

describe("03 A02 Argon2id password storage", () => {
  it("stores a salted Argon2id hash and verifies only the right password", async () => {
    const a = await hashPassword("correct horse battery staple");
    const b = await hashPassword("correct horse battery staple");
    expect(a).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(a).not.toBe(b); // unique salt per hash
    expect(a).not.toContain("correct horse");
    await expect(verifyPassword({ hash: a, password: "correct horse battery staple" })).resolves.toBe(true);
    await expect(verifyPassword({ hash: a, password: "wrong horse battery staple" })).resolves.toBe(false);
  });

  it("treats a malformed stored hash as a failed check, not an error", async () => {
    await expect(verifyPassword({ hash: "not-a-hash", password: "x" })).resolves.toBe(false);
  });
});

describe("03 A04 preference cookies", () => {
  it("are HttpOnly and SameSite=Lax, and Secure in production", () => {
    expect(preferenceCookieOptions(true)).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true, path: "/" });
    expect(preferenceCookieOptions(false).secure).toBe(false);
  });
});
