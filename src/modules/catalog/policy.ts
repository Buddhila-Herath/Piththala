/**
 * catalog policy — Categories, translations, media, products, revisions, variants, offers, collections and articles (spec p.5, D04–D06).
 * Maps each operation in this module to an access Requirement (src/lib/authz/policy.ts).
 * Unlisted operations default to deny.
 */
import type { Requirement } from "@/lib/authz/policy";

export const catalogPolicy = {} satisfies Record<string, (...args: never[]) => Requirement>;
