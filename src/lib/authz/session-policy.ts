/**
 * Session lifetime and assurance (ADR-014; owner decision D8; 03 A04, T04).
 *
 * Better Auth slides `expires` forward as a session is used, with no absolute cap. These rules add one,
 * and a much shorter idle limit for accounts holding any platform grant:
 *
 *   ordinary            idle 7 days (Better Auth expiresIn)   absolute 30 days from createdAt
 *   platform grant      idle 30 minutes                       absolute 12 hours from createdAt
 *   step-up             assurance MFA verified within the last 10 minutes
 *
 * Pure functions over plain values, so every boundary can be tested with a fixed clock.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const SESSION_LIMITS = {
  ordinary: { idleMs: 7 * DAY, absoluteMs: 30 * DAY },
  platform: { idleMs: 30 * MINUTE, absoluteMs: 12 * HOUR },
} as const;
export const STEP_UP_WINDOW_MS = 10 * MINUTE;
/** Platform sessions record activity at most this often, to keep writes bounded. */
export const ACTIVITY_TOUCH_MS = MINUTE;

export interface SessionTimes {
  createdAt: Date;
  /** Last recorded activity (Session.updatedAt). */
  lastActive: Date;
  /** Better Auth's sliding expiry. */
  expires: Date;
}

export type SessionVerdict =
  { valid: true; touch: boolean } | { valid: false; reason: "expired" | "absolute" | "idle" };

export function sessionVerdict(times: SessionTimes, platform: boolean, now: Date): SessionVerdict {
  const limits = platform ? SESSION_LIMITS.platform : SESSION_LIMITS.ordinary;
  const t = now.getTime();
  if (times.expires.getTime() <= t) return { valid: false, reason: "expired" };
  if (t - times.createdAt.getTime() >= limits.absoluteMs) return { valid: false, reason: "absolute" };
  const idle = t - times.lastActive.getTime();
  if (idle >= limits.idleMs) return { valid: false, reason: "idle" };
  return { valid: true, touch: platform && idle >= ACTIVITY_TOUCH_MS };
}

/** MFA assurance on the current session, set only by the server after a verified second factor. */
export function hasMfa(assurance: string | null | undefined): boolean {
  return assurance === "MFA";
}

/** Fresh step-up: MFA assurance verified within the last ten minutes. */
export function hasFreshStepUp(assurance: string | null | undefined, assuredAt: Date | null | undefined, now: Date) {
  if (!hasMfa(assurance) || !assuredAt) return false;
  const age = now.getTime() - assuredAt.getTime();
  return age >= 0 && age < STEP_UP_WINDOW_MS;
}
