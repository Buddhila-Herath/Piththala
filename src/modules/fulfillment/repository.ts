/**
 * fulfillment repository — data access only. Every function takes a transaction-scoped client (Tx) and an
 * explicit owner or shop scope in its WHERE clause (spec p.1 "Repositories").
 */
import type { Tx } from "@/lib/db";

export type FulfillmentTx = Tx;
