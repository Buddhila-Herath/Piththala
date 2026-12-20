import { describe, expect, it } from "vitest";
import { buildCsp, staticSecurityHeaders } from "./headers";
import { isSameOriginRequest } from "./origin";
import { safeReturnPath } from "./redirect";
import { neutralizeCell, toCsv } from "./csv";
import { checkContent, checkDeclared, objectKey, sniff } from "./upload";
import { RateLimiter } from "./rate-limit";

const ORIGIN = "http://localhost:3000";

describe("P11 open redirects", () => {
  it.each([
    ["https://evil.example/", "/"],
    ["//evil.example", "/"],
    ["/\\evil.example", "/"],
    ["%2F%2Fevil.example", "/"],
    ["/%2F%2Fevil.example", "/"],
    ["javascript:alert(1)", "/"],
    ["/api/v1/health", "/"],
    ["/account\nx", "/"],
    ["", "/"],
  ])("rejects %j", (input, expected) => {
    expect(safeReturnPath(input)).toBe(expected);
  });

  it("keeps a local path with query and hash", () => {
    expect(safeReturnPath("/category/lamps?sort=priceAsc#top")).toBe("/category/lamps?sort=priceAsc#top");
  });
});

describe("P04/T05 CSRF origin check", () => {
  it("accepts our own origin and rejects others", () => {
    expect(isSameOriginRequest(new Headers({ origin: ORIGIN }), [ORIGIN])).toBe(true);
    expect(isSameOriginRequest(new Headers({ origin: "https://evil.example" }), [ORIGIN])).toBe(false);
  });
  it("fails closed when neither Origin nor Sec-Fetch-Site proves same origin", () => {
    expect(isSameOriginRequest(new Headers(), [ORIGIN])).toBe(false);
    expect(isSameOriginRequest(new Headers({ "sec-fetch-site": "cross-site" }), [ORIGIN])).toBe(false);
    expect(isSameOriginRequest(new Headers({ "sec-fetch-site": "same-origin" }), [ORIGIN])).toBe(true);
  });
});

describe("F04/P03/P11 security headers", () => {
  it("uses a nonce, forbids framing and objects, and has no unsafe-inline scripts", () => {
    const csp = buildCsp("abc", { dev: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(csp).not.toContain("unsafe-eval");
  });
  it("sets nosniff, DENY framing and HSTS in production", () => {
    const h = staticSecurityHeaders(true);
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Strict-Transport-Security"]).toMatch(/max-age=\d+/);
  });
});

describe("P12 spreadsheet formula injection", () => {
  it.each(["=1+1", "+SUM(A1)", "-2", "@cmd", "\tx"])("neutralizes %j", (value) => {
    expect(neutralizeCell(value).startsWith(`"'`)).toBe(true);
  });
  it("quotes and escapes ordinary cells", () => {
    expect(neutralizeCell('He said "hi"')).toBe('"He said ""hi"""');
    expect(toCsv(["a"], [[10n]])).toBe('"a"\r\n"10"\r\n');
  });
});

describe("DB07/P19–P21/T07 uploads", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0]);
  const pdf = new TextEncoder().encode("%PDF-1.7");

  it("rejects archives by default", () => {
    expect(sniff(zip)).toBe("archive");
    expect(checkContent("PRODUCT", "image/jpeg", zip, 100)).toEqual({ ok: false, reason: "archive_rejected" });
  });
  it("rejects content that conflicts with the declared type", () => {
    expect(checkContent("EVIDENCE", "image/png", jpeg, 100)).toEqual({ ok: false, reason: "content_mismatch" });
  });
  it("enforces purpose allowlists and size caps", () => {
    expect(checkDeclared("PRODUCT", "application/pdf", 100)).toEqual({ ok: false, reason: "type_not_allowed" });
    expect(checkDeclared("PRODUCT", "image/svg+xml", 100)).toEqual({ ok: false, reason: "type_not_allowed" });
    expect(checkDeclared("REVIEW", "image/jpeg", 50 * 1024 * 1024)).toEqual({ ok: false, reason: "too_large" });
    expect(checkContent("EVIDENCE", "application/pdf", pdf, 100)).toEqual({ ok: true, mime: "application/pdf" });
  });
  it("P07: generates storage keys server-side without client names", () => {
    const key = objectKey("PRODUCT", "owner-1", "image/jpeg");
    expect(key).toMatch(/^quarantine\/product\/owner-1\/[0-9a-f-]{36}\.jpg$/);
    expect(key).not.toContain("..");
  });
});

describe("B04/P14/P30 rate limiting", () => {
  it("allows up to the limit, then rejects until the window resets", () => {
    const limiter = new RateLimiter(2, 1_000);
    expect(limiter.hit("k", 0).allowed).toBe(true);
    expect(limiter.hit("k", 1).allowed).toBe(true);
    expect(limiter.hit("k", 2).allowed).toBe(false);
    expect(limiter.hit("other", 2).allowed).toBe(true);
    expect(limiter.hit("k", 1_001).allowed).toBe(true);
  });
  it("bounds memory under many keys", () => {
    const limiter = new RateLimiter(1, 60_000, 100);
    for (let i = 0; i < 1_000; i++) limiter.hit(`ip-${i}`, 0);
    expect((limiter as unknown as { buckets: Map<string, unknown> }).buckets.size).toBeLessThanOrEqual(100);
  });
});
