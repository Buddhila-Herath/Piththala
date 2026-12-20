import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AppError, problemBody, problemOf, type ErrorCode } from "@/lib/errors";

/** 06 API01/API10: the published contract and the implementation agree. */
const spec = JSON.parse(readFileSync("docs/contracts/openapi.json", "utf8"));
const problemSchema = spec.components.schemas.Problem;
const CODES: ErrorCode[] = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "VALIDATION",
  "RATE_LIMITED",
  "INTERNAL",
];

/** Minimal structural check for the subset of JSON Schema the contract uses. */
function conforms(
  value: Record<string, unknown>,
  schema: { required: string[]; properties: Record<string, { enum?: unknown[] }>; additionalProperties?: boolean },
) {
  for (const key of schema.required) expect(value, `missing ${key}`).toHaveProperty(key);
  if (schema.additionalProperties === false) {
    for (const key of Object.keys(value)) expect(Object.keys(schema.properties), `unexpected ${key}`).toContain(key);
  }
  for (const [key, prop] of Object.entries(schema.properties)) {
    if (prop.enum && key in value) expect(prop.enum).toContain(value[key]);
  }
}

describe("06 API01/API10 contract matches implementation", () => {
  it("lists exactly the implemented error codes", () => {
    expect(problemSchema.properties.code.enum).toEqual(CODES);
  });

  it("every problem the server can produce conforms to the Problem schema", () => {
    for (const code of CODES) conforms({ ...problemOf(code, "trace-0001") }, problemSchema);
    const withErrors = problemBody(
      new AppError("VALIDATION", undefined, [{ field: "q", code: "too_small" }]),
      "trace-0002",
    );
    conforms({ ...withErrors }, problemSchema);
    conforms(withErrors.errors![0] as unknown as Record<string, unknown>, spec.components.schemas.FieldProblem);
  });

  it("documented examples conform to their schemas", () => {
    const rateLimited = spec.components.responses.RateLimited.content["application/problem+json"].example;
    conforms(rateLimited, problemSchema);
    expect(rateLimited).toEqual(problemOf("RATE_LIMITED", rateLimited.traceId));
    const health = spec.paths["/health"].get.responses;
    for (const status of ["200", "503"])
      conforms(health[status].content["application/json"].example, spec.components.schemas.Health);
  });
});
