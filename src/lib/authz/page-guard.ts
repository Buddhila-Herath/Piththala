import "server-only";
import { forbidden, unauthorized } from "next/navigation";
import { evaluate, type Requirement } from "./policy";
import type { Actor } from "./actor";

/**
 * Server-side gate for private pages (03 A09, F01; 10 SEO04). Guests get the 401 page and signed-in
 * callers without the requirement get the 403 page. Next.js adds `noindex` to both and the response
 * carries no private data. Call it at the top of each private page, not only in a shared layout,
 * because client navigation can render a page without re-running its parent layout.
 */
export function guardPage(actor: Actor, requirement: Requirement): void {
  const decision = evaluate(actor, requirement);
  if (decision.allowed) return;
  if (decision.reason === "unauthenticated") unauthorized();
  forbidden();
}
