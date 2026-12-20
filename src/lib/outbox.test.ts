import { describe, expect, it } from "vitest";
import { backoffMs } from "./outbox";

describe("ADR-018 outbox backoff", () => {
  it("grows exponentially, is capped at six hours and never drops below 15 seconds", () => {
    const max = (n: number) => backoffMs(n, (ceiling) => ceiling);
    expect(max(1)).toBe(30_000);
    expect(max(2)).toBe(60_000);
    expect(max(5)).toBe(480_000);
    expect(max(30)).toBe(6 * 60 * 60 * 1000);
    expect(backoffMs(3, () => 0)).toBe(15_000);
  });

  it("uses full jitter within the ceiling by default", () => {
    for (let i = 0; i < 50; i++) {
      const delay = backoffMs(4);
      expect(delay).toBeGreaterThanOrEqual(15_000);
      expect(delay).toBeLessThanOrEqual(240_000);
    }
  });
});
