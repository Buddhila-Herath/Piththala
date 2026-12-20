import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

/** Opaque request ID, reused from the proxy header when present (spec p.13 correlation). */
export function requestIdOf(req: NextRequest): string {
  return req.headers.get("x-request-id") ?? crypto.randomUUID();
}

type Handler<C> = (req: NextRequest, ctx: C, requestId: string) => Promise<NextResponse>;

/**
 * Thin route-handler wrapper (spec p.10): attaches a request ID and maps any thrown error to the
 * error contract. Unexpected errors are logged server-side only.
 */
export function route<C = unknown>(handler: Handler<C>) {
  return async (req: NextRequest, ctx: C): Promise<NextResponse> => {
    const requestId = requestIdOf(req);
    try {
      const res = await handler(req, ctx, requestId);
      res.headers.set("x-request-id", requestId);
      return res;
    } catch (err) {
      const log = logger.child({ requestId, method: req.method, path: req.nextUrl.pathname });
      if (!(err instanceof Error && err.name === "AppError") && !(err instanceof Error && err.name === "ZodError")) {
        log.error({ err }, "unhandled route error");
      }
      return errorResponse(err, requestId);
    }
  };
}

/** JSON serializer for bigint money (wire format: base-10 minor-unit strings). */
export function json<T>(body: T, init?: ResponseInit): NextResponse {
  const text = JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString(10) : v));
  return new NextResponse(text, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
}
