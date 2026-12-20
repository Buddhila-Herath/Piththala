import { describe, expect, it } from "vitest";
import { inputDigest, parseIdempotencyKey, stableJson } from "./idempotency";

describe("ADR-016 idempotency input digest and key shape", () => {
  it("canonicalizes key order, drops undefined and serializes bigint", () => {
    expect(stableJson({ b: 1, a: { d: [1, { z: 1, y: 2 }], c: undefined } })).toBe(
      '{"a":{"d":[1,{"y":2,"z":1}]},"b":1}',
    );
    expect(stableJson(10n)).toBe('"10"');
    expect(stableJson(null)).toBe("null");
    expect(stableJson(undefined)).toBe("null");
    expect(inputDigest({ a: 1, b: 2 })).toBe(inputDigest({ b: 2, a: 1 }));
    expect(inputDigest({ a: 1 })).not.toBe(inputDigest({ a: 2 }));
  });

  it("accepts well-formed keys and rejects malformed ones with a 422 on the header", () => {
    expect(parseIdempotencyKey("0d1f2e3c-4b5a-6978-8a9b-acbdcedf0102")).toBe("0d1f2e3c-4b5a-6978-8a9b-acbdcedf0102");
    for (const bad of [null, undefined, "", "short", "has space in it", "x".repeat(129), "semi;colon00"]) {
      expect(() => parseIdempotencyKey(bad)).toThrow(expect.objectContaining({ code: "VALIDATION" }));
    }
  });
});
