import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError, errorResponse, PROBLEM_CONTENT_TYPE, problemBody, toAppError } from "./errors";
import { traceIdFrom } from "./trace";

describe("07 ERR01 / 06 API07 RFC 9457 error contract", () => {
  it("maps codes to the documented HTTP statuses", () => {
    expect(new AppError("UNAUTHENTICATED").status).toBe(401);
    expect(new AppError("FORBIDDEN").status).toBe(403);
    expect(new AppError("NOT_FOUND").status).toBe(404);
    expect(new AppError("CONFLICT").status).toBe(409);
    expect(new AppError("VALIDATION").status).toBe(422);
    expect(new AppError("RATE_LIMITED").status).toBe(429);
    expect(new AppError("INTERNAL").status).toBe(500);
  });

  it("turns schema failures into 422 problems with field codes", () => {
    const parsed = z.object({ minPrice: z.string().regex(/^\d+$/) }).safeParse({ minPrice: "abc" });
    const body = problemBody(toAppError(parsed.error), "trace-0001");
    expect(body).toMatchObject({
      type: "urn:piththala:problem:validation",
      status: 422,
      code: "VALIDATION",
      messageKey: "errors.validation",
      errors: [{ field: "minPrice", code: "invalid_format" }],
      traceId: "trace-0001",
    });
  });

  it("never leaks internal error details (03 B07)", () => {
    const body = problemBody(
      toAppError(new Error("connect ECONNREFUSED 10.0.0.5:5432 password=hunter2")),
      "trace-0002",
    );
    expect(JSON.stringify(body)).not.toMatch(/hunter2|10\.0\.0\.5|ECONNREFUSED/);
    expect(body).toEqual({
      type: "urn:piththala:problem:internal",
      title: "Unexpected error",
      status: 500,
      code: "INTERNAL",
      messageKey: "errors.internal",
      traceId: "trace-0002",
    });
  });

  it("responds with application/problem+json, no-store and the trace ID header", async () => {
    const res = errorResponse(new AppError("CONFLICT"), "trace-0003");
    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toBe(PROBLEM_CONTENT_TYPE);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-request-id")).toBe("trace-0003");
    expect((await res.json()).traceId).toBe("trace-0003");
  });
});

describe("07 ERR10 trace IDs", () => {
  it("keeps well-formed IDs and replaces anything else", () => {
    expect(traceIdFrom("0b6c4f1e-3a2d-4c5b-9e8f-112233445566")).toBe("0b6c4f1e-3a2d-4c5b-9e8f-112233445566");
    for (const bad of [null, "", "short", "has space here", "x\nforged=1", "a".repeat(65)]) {
      expect(traceIdFrom(bad)).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});
