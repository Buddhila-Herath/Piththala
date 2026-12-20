/**
 * Money rules (spec p.7). Amounts are integer LKR minor units held as bigint; rates are basis points.
 * Unit markup = round_half_up(base * rate / 10_000), computed once per unit, then multiplied by quantity.
 */

export type Minor = bigint;

export const BPS_DENOMINATOR = 10_000n;
export const DEFAULT_MARKUP_BPS = 1_000;

function assertRate(rateBps: number): void {
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10_000) {
    throw new RangeError(`rate must be an integer between 0 and 10000 basis points, got ${rateBps}`);
  }
}

function assertNonNegative(value: Minor, name: string): void {
  if (value < 0n) throw new RangeError(`${name} must be nonnegative`);
}

/** Unit markup in minor units, rounded half up once per unit. */
export function unitMarkup(baseMinor: Minor, rateBps: number): Minor {
  assertNonNegative(baseMinor, "base");
  assertRate(rateBps);
  const numerator = baseMinor * BigInt(rateBps);
  // Half up for nonnegative values: floor((n + d/2) / d)
  return (numerator + BPS_DENOMINATOR / 2n) / BPS_DENOMINATOR;
}

export interface LinePrice {
  unitBase: Minor;
  unitMarkup: Minor;
  unitPublic: Minor;
  quantity: number;
  lineBase: Minor;
  lineMarkup: Minor;
  linePublic: Minor;
}

export function priceLine(baseMinor: Minor, quantity: number, rateBps: number): LinePrice {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
  const markup = unitMarkup(baseMinor, rateBps);
  const q = BigInt(quantity);
  return {
    unitBase: baseMinor,
    unitMarkup: markup,
    unitPublic: baseMinor + markup,
    quantity,
    lineBase: baseMinor * q,
    lineMarkup: markup * q,
    linePublic: (baseMinor + markup) * q,
  };
}

export interface SuborderTotals {
  base: Minor;
  markup: Minor;
  items: Minor;
  shipping: Minor;
  total: Minor;
}

export function totalSuborder(lines: LinePrice[], shippingMinor: Minor): SuborderTotals {
  assertNonNegative(shippingMinor, "shipping");
  const base = lines.reduce((s, l) => s + l.lineBase, 0n);
  const markup = lines.reduce((s, l) => s + l.lineMarkup, 0n);
  return { base, markup, items: base + markup, shipping: shippingMinor, total: base + markup + shippingMinor };
}

export function totalOrder(suborders: SuborderTotals[]): SuborderTotals {
  return suborders.reduce<SuborderTotals>(
    (acc, s) => ({
      base: acc.base + s.base,
      markup: acc.markup + s.markup,
      items: acc.items + s.items,
      shipping: acc.shipping + s.shipping,
      total: acc.total + s.total,
    }),
    { base: 0n, markup: 0n, items: 0n, shipping: 0n, total: 0n },
  );
}

/** Wire format (spec p.19): money is a base-10 minor-unit string. */
export function toWire(value: Minor): string {
  return value.toString(10);
}

export function fromWire(value: string): Minor {
  if (!/^\d+$/.test(value)) throw new RangeError("money must be a nonnegative base-10 integer string");
  return BigInt(value);
}

/** Whole rupees → minor units (cents). LKR has 2 minor digits. */
export function rupees(amount: number): Minor {
  if (!Number.isInteger(amount)) throw new RangeError("use integer rupees");
  return BigInt(amount) * 100n;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** Display LKR consistently in any locale (spec p.3). */
export function formatLKR(value: Minor, locale: string = "en"): string {
  const key = locale;
  let fmt = formatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(`${locale}-LK`, {
      style: "currency",
      currency: "LKR",
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    formatters.set(key, fmt);
  }
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / 100n;
  const cents = abs % 100n;
  // Format via string to stay integer-safe beyond Number.MAX_SAFE_INTEGER.
  const n = Number(`${negative ? "-" : ""}${whole}.${cents.toString().padStart(2, "0")}`);
  return fmt.format(n);
}
