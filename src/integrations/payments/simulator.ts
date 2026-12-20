import type { PAYMENT_OUTCOMES } from "@/lib/domain/values";

/**
 * Simulated payment adapter (spec p.8 step 5, p.10 POST /simulation). V1 accepts no real card or
 * bank details. The simulator produces provider-shaped events that flow through the same
 * deduplicated payment service a future signed provider callback will use (milestone 4).
 */
export type SimulatedOutcome = (typeof PAYMENT_OUTCOMES)[number];

export interface ProviderEvent {
  provider: "simulator";
  externalKey: string;
  reference: string;
  outcome: SimulatedOutcome;
  amount: bigint;
  currency: "LKR";
}

export function simulateEvent(
  reference: string,
  outcome: SimulatedOutcome,
  amount: bigint,
  externalKey: string = `sim_${crypto.randomUUID()}`,
): ProviderEvent {
  return { provider: "simulator", externalKey, reference, outcome, amount, currency: "LKR" };
}
