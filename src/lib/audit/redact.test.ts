import { describe, expect, it } from "vitest";
import { maskEmail, redact, REDACTED } from "./redact";

describe("03 L02 / P32 audit redaction", () => {
  it("drops secrets at any depth and in arrays", () => {
    const out = redact({
      password: "hunter2",
      nested: { token: "t", items: [{ secret: "s", digest: "d", ok: 1 }] },
      backupCodes: ["a", "b"],
    });
    expect(out).toEqual({
      password: REDACTED,
      nested: { token: REDACTED, items: [{ secret: REDACTED, digest: REDACTED, ok: 1 }] },
      backupCodes: REDACTED,
    });
  });

  it("masks contact details but keeps them distinguishable", () => {
    expect(redact({ email: "owner@example.invalid", phone: "+94770000000" })).toEqual({
      email: "o***@example.invalid",
      phone: "+***0",
    });
    expect(maskEmail("not-an-email")).toBe("n***l");
  });

  it("serializes bigint and dates, bounds depth and leaves the input untouched", () => {
    const input = {
      amount: 1500n,
      at: new Date("2027-01-01T00:00:00Z"),
      a: { b: { c: { d: { e: { f: { g: 1 } } } } } },
    };
    const out = redact(input) as Record<string, unknown>;
    expect(out.amount).toBe("1500");
    expect(out.at).toBe("2027-01-01T00:00:00.000Z");
    expect(JSON.stringify(out)).toContain(REDACTED);
    expect(input.amount).toBe(1500n);
    expect(redact(null)).toBeNull();
    expect(redact("plain")).toBe("plain");
  });
});
