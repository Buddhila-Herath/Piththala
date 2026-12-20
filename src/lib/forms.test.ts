import { describe, expect, it } from "vitest";
import { z } from "zod";
import { fixedClock, systemClock } from "./context";
import { failed, fieldErrorsOf, invalid, isFieldErrorKey } from "./forms";

describe("ADR-009 / 08 FORM07 form contract", () => {
  const schema = z.object({
    email: z.email({ error: "email" }),
    name: z.string().min(1, { error: "required" }).max(5),
    nested: z.object({ code: z.string().regex(/^\d{6}$/, { error: "not-a-key" }) }),
  });

  it("maps the first problem per field to a localized message key", () => {
    const result = schema.safeParse({ email: "nope", name: "toolongname", nested: { code: "12" } });
    expect(result.success).toBe(false);
    expect(fieldErrorsOf(result.error!)).toEqual({ email: "email", name: "tooLong", "nested.code": "invalid" });
  });

  it("never passes validator text through and builds action results", () => {
    expect(isFieldErrorKey("required")).toBe(true);
    expect(isFieldErrorKey("Expected string, received number")).toBe(false);
    expect(invalid({ email: "email" })).toEqual({ ok: false, fieldErrors: { email: "email" } });
    expect(failed("errors.internal")).toEqual({ ok: false, formError: "errors.internal" });
    const root = z.string({ error: "required" }).safeParse(1);
    expect(fieldErrorsOf(root.error!)).toEqual({ _: "required" });
  });
});

describe("service context clock", () => {
  it("fixes time for expiry tests and reads the system clock otherwise", () => {
    expect(fixedClock("2027-01-01T00:00:00Z").now().toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(Math.abs(systemClock.now().getTime() - Date.now())).toBeLessThan(1000);
  });
});
