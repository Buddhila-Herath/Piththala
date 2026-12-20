import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError, errorBody, toAppError } from "./errors";

describe("spec p.10 error contract / B07 safe errors", () => {
  it("maps codes to the documented HTTP statuses", () => {
    expect(new AppError("UNAUTHENTICATED").status).toBe(401);
    expect(new AppError("FORBIDDEN").status).toBe(403);
    expect(new AppError("NOT_FOUND").status).toBe(404);
    expect(new AppError("CONFLICT").status).toBe(409);
    expect(new AppError("VALIDATION").status).toBe(422);
    expect(new AppError("RATE_LIMITED").status).toBe(429);
  });

  it("turns schema failures into 422 field errors", () => {
    const parsed = z.object({ minPrice: z.string().regex(/^\d+$/) }).safeParse({ minPrice: "abc" });
    const err = toAppError(parsed.error);
    expect(err.status).toBe(422);
    expect(Object.keys(err.fieldErrors ?? {})).toEqual(["minPrice"]);
  });

  it("never leaks internal error details", () => {
    const err = toAppError(new Error("connect ECONNREFUSED 10.0.0.5:5432 password=hunter2"));
    const body = errorBody(err, "req-1");
    expect(JSON.stringify(body)).not.toContain("hunter2");
    expect(JSON.stringify(body)).not.toContain("10.0.0.5");
    expect(body.error).toEqual({ code: "INTERNAL", messageKey: "errors.internal", requestId: "req-1" });
  });
});
