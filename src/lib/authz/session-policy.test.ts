import { describe, expect, it } from "vitest";
import { hasFreshStepUp, hasMfa, sessionVerdict, SESSION_LIMITS, STEP_UP_WINDOW_MS } from "./session-policy";

const t0 = new Date("2027-01-01T00:00:00Z");
const at = (ms: number) => new Date(t0.getTime() + ms);
const times = (over: Partial<{ createdAt: Date; lastActive: Date; expires: Date }> = {}) => ({
  createdAt: t0,
  lastActive: t0,
  expires: at(7 * 24 * 3600_000),
  ...over,
});

describe("ADR-014 / D8 session lifetime", () => {
  it("accepts an ordinary session inside both limits", () => {
    expect(sessionVerdict(times(), false, at(1000))).toEqual({ valid: true, touch: false });
  });

  it("enforces Better Auth's own expiry", () => {
    expect(sessionVerdict(times({ expires: at(10) }), false, at(10))).toEqual({ valid: false, reason: "expired" });
  });

  it("caps an ordinary session at 30 days however often it is used", () => {
    const busy = times({ lastActive: at(SESSION_LIMITS.ordinary.absoluteMs - 1), expires: at(40 * 24 * 3600_000) });
    expect(sessionVerdict(busy, false, at(SESSION_LIMITS.ordinary.absoluteMs - 1)).valid).toBe(true);
    expect(sessionVerdict(busy, false, at(SESSION_LIMITS.ordinary.absoluteMs))).toEqual({
      valid: false,
      reason: "absolute",
    });
  });

  it("ends a platform session after 30 idle minutes and after 12 hours in all", () => {
    const idle = SESSION_LIMITS.platform.idleMs;
    expect(sessionVerdict(times(), true, at(idle - 1)).valid).toBe(true);
    expect(sessionVerdict(times(), true, at(idle))).toEqual({ valid: false, reason: "idle" });
    const active = times({ lastActive: at(SESSION_LIMITS.platform.absoluteMs - 1000) });
    expect(sessionVerdict(active, true, at(SESSION_LIMITS.platform.absoluteMs))).toEqual({
      valid: false,
      reason: "absolute",
    });
  });

  it("asks to record platform activity at most once a minute", () => {
    expect(sessionVerdict(times(), true, at(59_000))).toEqual({ valid: true, touch: false });
    expect(sessionVerdict(times(), true, at(60_000))).toEqual({ valid: true, touch: true });
  });
});

describe("ADR-014 assurance and step-up", () => {
  it("grants MFA only for the server-set MFA assurance", () => {
    expect(hasMfa("MFA")).toBe(true);
    for (const v of ["PASSWORD", "mfa", "", null, undefined]) expect(hasMfa(v)).toBe(false);
  });

  it("treats step-up as fresh for ten minutes after verification", () => {
    expect(hasFreshStepUp("MFA", t0, at(STEP_UP_WINDOW_MS - 1))).toBe(true);
    expect(hasFreshStepUp("MFA", t0, at(STEP_UP_WINDOW_MS))).toBe(false);
    expect(hasFreshStepUp("MFA", at(5000), t0)).toBe(false); // verified "in the future": clock skew, refuse
    expect(hasFreshStepUp("PASSWORD", t0, at(1))).toBe(false);
    expect(hasFreshStepUp("MFA", null, at(1))).toBe(false);
  });
});
