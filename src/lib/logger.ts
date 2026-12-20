import "server-only";
import pino from "pino";

/**
 * Structured logger (spec p.11: redact cookies, tokens, addresses and evidence from logs).
 * Correlate requests, jobs and orders with opaque IDs via child loggers: logger.child({ requestId }).
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "piththala" },
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      'req.headers["x-csrf-token"]',
      'req.headers["idempotency-key"]',
      "*.password",
      "*.token",
      "*.secret",
      "*.address",
      "*.phone",
      "*.line1",
      "*.line2",
      "*.evidence",
    ],
    censor: "[redacted]",
  },
});
