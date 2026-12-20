import type { Instrumentation } from "next";

/**
 * Correlates server render errors (07 ERR06, ERR09, ERR10): logs the Next.js `digest` that the error
 * page shows users as a support reference, next to our `traceId` from the x-request-id header.
 * The digest and traceId are separate IDs; this event is where they meet.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logger } = await import("@/lib/logger");
  const { traceIdFrom } = await import("@/lib/trace");
  const header = request.headers["x-request-id"];
  logger.error(
    {
      err,
      traceId: traceIdFrom(Array.isArray(header) ? header[0] : header),
      digest: typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined,
      method: request.method,
      route: context.routePath,
      routeType: context.routeType,
    },
    "request error",
  );
};
