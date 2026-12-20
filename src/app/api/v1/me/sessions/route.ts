import { json, route } from "@/lib/http";
import { listSessions } from "@/modules/identity/service";

export const dynamic = "force-dynamic";

/** A018 GET /me/sessions: devices and expiry for the caller only, without cookie or token values. */
export const GET = route(async () => json(await listSessions()));
