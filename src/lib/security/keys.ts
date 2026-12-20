import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Purpose-bound keys (03 K02, K05). Every HMAC use derives its own key from the one server secret, so
 * a value minted for one purpose (a CSRF token) can never be replayed as another (a subject digest).
 */
export type KeyPurpose = "csrf" | "subject-digest" | "evidence-link";

export function deriveKey(secret: string, purpose: KeyPurpose): Buffer {
  return createHmac("sha256", secret).update(`piththala:${purpose}:v1`).digest();
}

export function hmac(key: Buffer, message: string): string {
  return createHmac("sha256", key).update(message).digest("base64url");
}

/** Constant-time comparison of two base64url strings (03 A05). Different lengths compare unequal. */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Normalized email for matching and digests: trimmed and lower-cased. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * HMAC of a normalized email (ADR-019). Throttle keys and security events use this instead of the
 * email, so neither table stores the address.
 */
export function subjectDigest(secret: string, email: string): string {
  return hmac(deriveKey(secret, "subject-digest"), normalizeEmail(email));
}
