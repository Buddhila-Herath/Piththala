import type { Actor } from "@/lib/authz/actor";

/**
 * Service context (spec p.1 "Application services"; ADR-013). Every service call receives who is
 * acting, the request's trace ID and a clock. Tests inject a fixed clock to exercise expiry
 * (invitations, sessions, step-up windows) without sleeping.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

export const fixedClock = (at: Date | string): Clock => {
  const time = new Date(at).getTime();
  return { now: () => new Date(time) };
};

export interface ServiceContext {
  actor: Actor;
  traceId: string;
  clock: Clock;
}
