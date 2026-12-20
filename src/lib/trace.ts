/**
 * Trace IDs (07 ERR10, ERR11). One name everywhere: `traceId` in problem bodies, logs and the
 * Audit/SecurityEvent tables; carried in the `x-request-id` header. Values that are not shaped like
 * our IDs are replaced, so client input can never inject text into logs.
 */
const TRACE_ID = /^[A-Za-z0-9-]{8,64}$/;

export const newTraceId = (): string => crypto.randomUUID();

export function traceIdFrom(candidate: string | null | undefined): string {
  return candidate && TRACE_ID.test(candidate) ? candidate : newTraceId();
}
