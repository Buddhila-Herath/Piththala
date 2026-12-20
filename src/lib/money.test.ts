import { describe, expect, it } from "vitest";
import { formatLKR, fromWire, priceLine, rupees, toWire, totalOrder, totalSuborder, unitMarkup } from "./money";

describe("spec p.7 pricing and settlement math", () => {
  it("reproduces the worked checkout: 14,000 base + 1,400 markup + 800 shipping = 16,200", () => {
    const shopA = totalSuborder([priceLine(rupees(10_000), 1, 1_000)], rupees(500));
    const shopB = totalSuborder([priceLine(rupees(2_000), 2, 1_000)], rupees(300));

    expect(shopA.total).toBe(rupees(11_500));
    expect(shopB.total).toBe(rupees(4_700));

    const order = totalOrder([shopA, shopB]);
    expect(order.base).toBe(rupees(14_000));
    expect(order.markup).toBe(rupees(1_400));
    expect(order.shipping).toBe(rupees(800));
    expect(order.total).toBe(rupees(16_200));
  });

  it("rounds markup half up once per unit, then multiplies by quantity", () => {
    // 5 minor units * 10% = 0.5 → rounds up to 1 per unit.
    expect(unitMarkup(5n, 1_000)).toBe(1n);
    expect(unitMarkup(4n, 1_000)).toBe(0n);
    expect(priceLine(5n, 3, 1_000).lineMarkup).toBe(3n);
  });

  it("rejects invalid rates, quantities and negative money", () => {
    expect(() => unitMarkup(100n, 10_001)).toThrow(RangeError);
    expect(() => unitMarkup(100n, 1.5)).toThrow(RangeError);
    expect(() => unitMarkup(-1n, 1_000)).toThrow(RangeError);
    expect(() => priceLine(100n, 0, 1_000)).toThrow(RangeError);
  });

  it("uses base-10 minor-unit strings on the wire (spec p.19)", () => {
    expect(toWire(1_620_000n)).toBe("1620000");
    expect(fromWire("1620000")).toBe(1_620_000n);
    expect(() => fromWire("-5")).toThrow();
    expect(() => fromWire("1e3")).toThrow();
  });

  it("formats LKR consistently", () => {
    expect(formatLKR(rupees(16_200))).toContain("16,200.00");
  });
});
