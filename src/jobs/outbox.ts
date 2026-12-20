/**
 * Outbox worker (ADR-018): delivers due messages, retries failures with backoff, and clears expired
 * shared rate-limit buckets.
 *
 *   npm run jobs:outbox
 *
 * Safe to run on a schedule and concurrently: rows are claimed with FOR UPDATE SKIP LOCKED under a
 * lease. Each run is recorded in JobRun. Logs carry row ids and counts only, never payloads.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { getMailer } from "@/integrations/mail";
import { MAIL_TOPIC, mailHandler } from "@/integrations/mail/outbox";
import { logger } from "@/lib/logger";
import { drain } from "@/lib/outbox";
import { sweepShared } from "@/lib/security/shared-limit";

const MAX_BATCHES = 50;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const run = await db.jobRun.create({ data: { name: "outbox", started: new Date(), state: "RUNNING" } });
  const totals = { sent: 0, retried: 0, failed: 0, swept: 0 };
  try {
    const handlers = { [MAIL_TOPIC]: mailHandler(getMailer()) };
    for (let i = 0; i < MAX_BATCHES; i++) {
      const batch = await drain(db, handlers, {
        onError: (rowId, err) => logger.warn({ rowId, err }, "outbox delivery failed"),
      });
      totals.sent += batch.sent;
      totals.retried += batch.retried;
      totals.failed += batch.failed;
      if (batch.sent + batch.retried + batch.failed === 0) break;
    }
    totals.swept = await sweepShared(db);
    const summary = `sent=${totals.sent} retried=${totals.retried} failed=${totals.failed} swept=${totals.swept}`;
    await db.jobRun.update({ where: { id: run.id }, data: { finished: new Date(), state: "SUCCEEDED", summary } });
    logger.info(totals, "outbox run finished");
  } catch (err) {
    await db.jobRun.update({ where: { id: run.id }, data: { finished: new Date(), state: "FAILED" } });
    throw err;
  } finally {
    await db.$disconnect();
  }
}

main().catch((err: unknown) => {
  logger.error({ err }, "outbox run failed");
  process.exitCode = 1;
});
