import { z } from "zod";
import { notFound } from "@/lib/errors";
import { json, route } from "@/lib/http";
import { revokeSession, verifyApiCsrf } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

/** A019 POST /me/sessions/{id}/revoke: another user's session, or a malformed id, gives 404 (T01). */
export const POST = route<RouteContext<"/api/v1/me/sessions/[id]/revoke">>(async (_req, ctx) => {
  await verifyApiCsrf();
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw notFound();
  return json(await revokeSession(id.data));
});
