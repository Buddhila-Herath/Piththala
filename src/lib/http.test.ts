import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { json, MAX_JSON_BYTES, readJson, route } from "@/lib/http";
import { logger } from "@/lib/logger";

const TRACE = "0b8f9a52-4c1e-4f3a-9d2b-7a6c5e4d3f21";

const req = (body: string, type = "application/json") =>
  new NextRequest("http://localhost:3000/api/v1/x", { method: "POST", body, headers: { "content-type": type } });

async function problemOf(p: Promise<unknown>) {
  const err = await p.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(AppError);
  return err as AppError;
}

describe("08 FORM09 / 03 B01: readJson", () => {
  it("parses a JSON body, with or without a charset", async () => {
    expect(await readJson(req('{"a":1}'))).toEqual({ a: 1 });
    expect(await readJson(req("[1]", "application/json; charset=utf-8"))).toEqual([1]);
  });

  it("refuses another content type as a 422 on the whole body", async () => {
    const err = await problemOf(readJson(req('{"a":1}', "text/plain")));
    expect([err.status, err.fieldProblems]).toEqual([422, [{ field: "_", code: "invalid_body" }]]);
  });

  it("refuses unparseable text and oversize bodies with the same problem", async () => {
    expect((await problemOf(readJson(req("{nope")))).status).toBe(422);
    const big = JSON.stringify({ s: "x".repeat(MAX_JSON_BYTES) });
    expect((await problemOf(readJson(req(big)))).status).toBe(422);
  });
});

describe("07 ERR01/ERR06/ERR10: route()", () => {
  const call = (handler: Parameters<typeof route>[0]) =>
    route(handler)(new NextRequest("http://localhost:3000/api/v1/x", { headers: { "x-request-id": TRACE } }), {});

  it("passes a response through and stamps the trace ID", async () => {
    const res = await call(async () => json({ ok: true, n: 1n }));
    expect(res.headers.get("x-request-id")).toBe(TRACE);
    expect(await res.json()).toEqual({ ok: true, n: "1" }); // bigint money as a base-10 string
  });

  it("maps an AppError and a validation error to RFC 9457 problems", async () => {
    const denied = await call(async () => {
      throw new AppError("NOT_FOUND");
    });
    expect([denied.status, denied.headers.get("content-type")]).toEqual([404, "application/problem+json"]);
    expect(await denied.json()).toMatchObject({ code: "NOT_FOUND", traceId: TRACE });
    const invalid = await call(async () => {
      z.object({ a: z.string() }).parse({});
      return json({});
    });
    expect(invalid.status).toBe(422);
  });

  it("hides unexpected errors behind a 500 with no detail, logging the cause once server-side", async () => {
    const log = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const res = await call(async () => {
      throw new Error("db password is hunter2");
    });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("hunter2");
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatchObject({ traceId: TRACE, path: "/api/v1/x" });
    log.mockRestore();
  });
});
