import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** 06 API10/API13: the running server's health response matches the published schema. */
const spec = JSON.parse(readFileSync("docs/contracts/openapi.json", "utf8"));

test("API10: GET /api/v1/health matches the OpenAPI Health schema", async ({ request }) => {
  const res = await request.get("/api/v1/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/json");
  const body = await res.json();
  const schema = spec.components.schemas.Health;
  expect(Object.keys(body).sort()).toEqual([...schema.required].sort());
  expect(schema.properties.status.enum).toContain(body.status);
  expect(schema.properties.database.enum).toContain(body.database);
  expect(Number.isInteger(body.latencyMs)).toBe(true);
  expect(res.headers()["x-request-id"]).toMatch(new RegExp(spec.components.headers.TraceId.schema.pattern));
});
