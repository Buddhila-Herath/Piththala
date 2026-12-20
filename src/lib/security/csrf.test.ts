import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { assertCsrf, csrfToken, verifyCsrfToken } from "./csrf";
import { deriveKey, hmac, safeEqual, subjectDigest } from "./keys";

const SECRET = "s".repeat(32);

describe("ADR-016 / 03 A05 CSRF tokens", () => {
  it("accepts the token of the same session and purpose", () => {
    const token = csrfToken(SECRET, "session-1");
    expect(verifyCsrfToken(SECRET, "session-1", token)).toBe(true);
    expect(() => assertCsrf(SECRET, "session-1", token)).not.toThrow();
  });

  it("rejects another session's token, another purpose, another secret, and junk", () => {
    const token = csrfToken(SECRET, "session-1");
    expect(verifyCsrfToken(SECRET, "session-2", token)).toBe(false);
    expect(verifyCsrfToken(SECRET, "session-1", token, "form")).toBe(false);
    expect(verifyCsrfToken("t".repeat(32), "session-1", token)).toBe(false);
    for (const bad of [null, undefined, "", "x", "a".repeat(129)]) {
      expect(verifyCsrfToken(SECRET, "session-1", bad)).toBe(false);
    }
  });

  it("throws a 403 with a localized key on failure", () => {
    try {
      assertCsrf(SECRET, "session-1", "forged");
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).status).toBe(403);
      expect((err as AppError).messageKey).toBe("errors.csrf");
    }
  });
});

describe("03 K02 purpose-bound keys", () => {
  it("derives different keys per purpose, so values cannot cross purposes", () => {
    const a = hmac(deriveKey(SECRET, "csrf"), "x");
    const b = hmac(deriveKey(SECRET, "subject-digest"), "x");
    expect(a).not.toBe(b);
  });

  it("digests a normalized email and compares in constant time", () => {
    expect(subjectDigest(SECRET, " Owner@Example.INVALID ")).toBe(subjectDigest(SECRET, "owner@example.invalid"));
    expect(subjectDigest(SECRET, "owner@example.invalid")).not.toContain("owner");
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
