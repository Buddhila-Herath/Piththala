/**
 * identity service — loads the actor and scope, validates input, applies policy and orchestrates the
 * transaction (spec p.1 "Application services"). Route handlers and server actions call these.
 */
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildActor } from "@/lib/authz/build-actor";
import type { Actor } from "@/lib/authz/actor";
import { actorRecords } from "./repository";

/**
 * The caller for this request, built from the verified session plus current grants (03 A09, B07).
 * Errors propagate: if authorization cannot be evaluated, the request fails instead of guessing.
 * MFA assurance is false until the two-factor plugin ships (M2), so platform access stays closed.
 * Cached per request so a page and its layout share one lookup.
 */
export const currentActor = cache(async (): Promise<Actor> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return buildActor(null, null, { mfa: false });
  const records = await actorRecords(db, session.user.id, new Date());
  return buildActor(session.user.id, records, { mfa: false });
});
