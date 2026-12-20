import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { AppError, errorResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { traceIdFrom } from "@/lib/trace";

/**
 * The request's trace ID (07 ERR10). `proxy.ts` overwrites `x-request-id` with a server-generated
 * UUID on every request; anything that does not look like one of ours is replaced, never logged.
 */
export function traceIdOf(req: NextRequest): string {
  return traceIdFrom(req.headers.get("x-request-id"));
}

type Handler<C> = (req: NextRequest, ctx: C, traceId: string) => Promise<NextResponse>;

/**
 * Thin route-handler wrapper (07 ERR01, ERR06, ERR10): attaches the trace ID and maps any thrown
 * error to an RFC 9457 problem. Expected errors (AppError, validation) are not logged as failures;
 * unexpected ones are logged once here, with the cause kept server-side.
 */
export function route<C = unknown>(handler: Handler<C>) {
  return async (req: NextRequest, ctx: C): Promise<NextResponse> => {
    const traceId = traceIdOf(req);
    const started = performance.now();
    try {
      const res = await handler(req, ctx, traceId);
      res.headers.set("x-request-id", traceId);
      return res;
    } catch (err) {
      if (!(err instanceof AppError) && !(err instanceof ZodError)) {
        logger.error(
          {
            err,
            traceId,
            method: req.method,
            path: req.nextUrl.pathname,
            durationMs: Math.round(performance.now() - started),
          },
          "unhandled route error",
        );
      }
      return errorResponse(err, traceId);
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

/** Largest JSON body an API route reads (08 FORM09; 03 B04). Identity bodies are a few hundred bytes. */
export const MAX_JSON_BYTES = 16 * 1024;

/**
 * Reads a JSON request body (08 FORM09; 03 B01, B04). A missing or non-JSON content type, an oversize body
 * or unparseable text is a 422 on the whole body, never a 500, so clients get one stable problem.
 */
export async function readJson(req: NextRequest): Promise<unknown> {
  const invalid = () => new AppError("VALIDATION", "errors.validation", [{ field: "_", code: "invalid_body" }]);
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) throw invalid();
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_JSON_BYTES) throw invalid();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw invalid();
  }
}
