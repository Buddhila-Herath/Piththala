import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { drain, type OutboxHandler } from "@/lib/outbox";
import { getMailer } from "@/integrations/mail";
import { MAIL_TOPIC, mailHandler } from "@/integrations/mail/outbox";

/**
 * Outbox delivery inside the web process (ADR-018). After a response that enqueued mail, drain one
 * batch without delaying the user. `npm run jobs:outbox` is the retry path for anything left over.
 */
export const outboxHandlers = (): Record<string, OutboxHandler> => ({ [MAIL_TOPIC]: mailHandler(getMailer()) });

export function drainAfterResponse(): void {
  after(async () => {
    try {
      await drain(db, outboxHandlers(), {
        onError: (rowId, err) => logger.warn({ rowId, err }, "outbox delivery failed; will retry"),
      });
    } catch (err) {
      logger.error({ err }, "outbox drain failed");
    }
  });
}
