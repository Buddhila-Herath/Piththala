/**
 * Redaction for audit before/after values (03 L02, P32; 07 ERR08). Secrets are dropped entirely;
 * personal contact details are masked so an auditor can still tell records apart. The rules apply at
 * any depth and to arrays. Values are copied, never mutated.
 */
const SECRET_KEYS = new Set([
  "password",
  "secret",
  "token",
  "digest",
  "backupcodes",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "objectkey",
  "checksum",
  "url",
]);
const PERSONAL_KEYS = new Set(["email", "phone", "contact", "line1", "line2", "postcode", "ipaddress", "useragent"]);
const MAX_DEPTH = 6;
export const REDACTED = "[redacted]";

export function maskEmail(value: string): string {
  const at = value.lastIndexOf("@");
  if (at <= 0) return mask(value);
  return `${value[0]}***${value.slice(at)}`;
}

function mask(value: string): string {
  return value.length <= 2 ? "**" : `${value[0]}***${value[value.length - 1]}`;
}

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "bigint") return value.toString(10);
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return REDACTED;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    const k = key.toLowerCase();
    if (SECRET_KEYS.has(k)) out[key] = REDACTED;
    else if (PERSONAL_KEYS.has(k) && typeof inner === "string")
      out[key] = k === "email" ? maskEmail(inner) : mask(inner);
    else out[key] = redact(inner, depth + 1);
  }
  return out;
}
