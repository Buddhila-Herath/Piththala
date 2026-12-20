import "server-only";
import pino, { type DestinationStream } from "pino";
import pkg from "../../package.json" with { type: "json" };

/**
 * Structured logger (07 ERR06, ERR11; 03 O04, P32). JSON lines with time, level, service and release.
 * Correlate with `traceId` (same value as the x-request-id header and the problem body):
 * logger.child({ traceId }). Credentials and personal data are redacted by path; tests in
 * logger.test.ts prove it with synthetic secrets.
 */
export const REDACT_PATHS = [
  "req.headers.cookie",
  "req.headers.authorization",
  'req.headers["x-csrf-token"]',
  'req.headers["idempotency-key"]',
  "password",
  "token",
  "secret",
  "email",
  "to",
  "*.password",
  "*.token",
  "*.secret",
  "*.email",
  "*.to",
  "*.address",
  "*.phone",
  "*.line1",
  "*.line2",
  "*.evidence",
];

export const RELEASE = process.env.RELEASE ?? pkg.version;

export function createLogger(destination?: DestinationStream) {
  return pino(
    {
      level: process.env.LOG_LEVEL ?? "info",
      base: { service: "piththala", release: RELEASE },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: { paths: REDACT_PATHS, censor: "[redacted]" },
    },
    destination,
  );
}

export const logger = createLogger();
