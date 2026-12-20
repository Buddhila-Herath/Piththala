import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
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

describe("06 API01/API10: every /api/v1 route is documented, with conforming examples", () => {
  const routeFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? routeFiles(join(dir, e.name)) : e.name === "route.ts" ? [join(dir, e.name)] : [],
    );
  const toPath = (file: string) =>
    `/${relative("src/app/api/v1", dirname(file)).split(sep).join("/")}`.replace(/\[(\w+)\]/g, "{$1}");
  const methodsOf = (file: string) =>
    [...readFileSync(file, "utf8").matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) =>
      m[1].toLowerCase(),
    );

  it("documents exactly the implemented paths and methods", () => {
    const implemented = Object.fromEntries(routeFiles("src/app/api/v1").map((f) => [toPath(f), methodsOf(f).sort()]));
    const documented = Object.fromEntries(
      Object.entries(spec.paths as Record<string, Record<string, unknown>>).map(([p, ops]) => [
        p,
        Object.keys(ops).sort(),
      ]),
    );
    expect(documented).toEqual(implemented);
  });

  const resolve = (s: { $ref?: string }) => (s.$ref ? spec.components.schemas[s.$ref.split("/").pop()!] : s);
  type Media = { schema: { $ref?: string }; example?: Record<string, unknown> };
  const examples = Object.entries(spec.paths as Record<string, Record<string, Record<string, unknown>>>).flatMap(
    ([path, ops]) =>
      Object.entries(ops).flatMap(([method, op]) => {
        const out: [string, Media][] = [];
        const req = (op.requestBody as { content?: Record<string, Media> } | undefined)?.content?.["application/json"];
        if (req?.example) out.push([`${method} ${path} request`, req]);
        for (const [status, res] of Object.entries(
          (op.responses ?? {}) as Record<string, { content?: Record<string, Media> }>,
        )) {
          const media = res.content?.["application/json"];
          if (media?.example) out.push([`${method} ${path} ${status}`, media]);
        }
        return out;
      }),
  );

  it.each(examples)("%s example conforms", (_name, media) => {
    conforms(media.example!, resolve(media.schema));
  });
});
