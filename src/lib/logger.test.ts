import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createLogger, RELEASE } from "./logger";

function capture() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, done) {
      lines.push(chunk.toString());
      done();
    },
  });
  return { log: createLogger(stream), lines };
}

describe("07 ERR06/ERR11 structured, redacted logs", () => {
  it("redacts synthetic credentials and personal data at the top level and one level down", () => {
    const { log, lines } = capture();
    const SECRET = "synthetic-secret-7f3a";
    log.info(
      {
        traceId: "trace-1234",
        email: "buyer@example.test",
        token: SECRET,
        user: { password: SECRET, phone: "+94770000000", address: "1 Temple Rd" },
        mail: { to: "buyer@example.test" },
        req: { headers: { cookie: `session=${SECRET}`, authorization: `Bearer ${SECRET}` } },
      },
      "event",
    );
    const out = lines.join("");
    expect(out).not.toContain(SECRET);
    expect(out).not.toContain("buyer@example.test");
    expect(out).not.toContain("+94770000000");
    expect(out).toContain("[redacted]");
  });

  it("writes one JSON event with time, level, service, release and traceId", () => {
    const { log, lines } = capture();
    log.child({ traceId: "trace-5678" }).warn({ operation: "order.submit", durationMs: 12 }, "slow\nnext line");
    expect(lines).toHaveLength(1);
    const event = JSON.parse(lines[0]);
    expect(event).toMatchObject({ level: 40, service: "piththala", release: RELEASE, traceId: "trace-5678" });
    expect(event.time).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(event.msg).toBe("slow\nnext line"); // newline stays inside one JSON string (03 P32)
  });
});
