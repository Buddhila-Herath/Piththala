-- 07 ERR10/ERR11: one correlation name everywhere. The column holds the same value as the
-- x-request-id header and the `traceId` in RFC 9457 problem bodies and logs.
-- A single-step rename is safe here: no application code writes these tables yet (M1),
-- so there are no old readers or writers to keep compatible (05 DBM03 exception, recorded).
ALTER TABLE "Audit" RENAME COLUMN "requestId" TO "traceId";
ALTER TABLE "SecurityEvent" RENAME COLUMN "requestId" TO "traceId";
