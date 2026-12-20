import { db } from "@/lib/db";
import { json, route } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Liveness plus database reachability. Returns no configuration or personal data. */
export const GET = route(async () => {
  const started = Date.now();
  let database: "ok" | "unreachable" = "ok";
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    database = "unreachable";
  }
  return json(
    { status: database === "ok" ? "ok" : "degraded", database, latencyMs: Date.now() - started },
    { status: database === "ok" ? 200 : 503 },
  );
});
