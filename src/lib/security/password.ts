import "server-only";
import { hash, verify } from "@node-rs/argon2";

/**
 * Password hashing with salted Argon2id — 03-security-mechanism.md A02.
 * Parameters follow OWASP's minimum (m=19 MiB, t=2, p=1); measure and raise on production hardware.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword({ hash: stored, password }: { hash: string; password: string }): Promise<boolean> {
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}
