import { unauthenticated } from "@/lib/errors";
import { json, route } from "@/lib/http";
import { currentSession, signOut, verifyApiCsrf } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

/** A016 POST /auth/logout: revokes the current session (F05). */
export const POST = route(async () => {
  if (!(await currentSession())) throw unauthenticated();
  await verifyApiCsrf();
  await signOut();
  return json({ revoked: true });
});
