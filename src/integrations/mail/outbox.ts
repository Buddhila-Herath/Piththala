import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";
import { enqueue, type OutboxRow } from "@/lib/outbox";
import { isMailTemplate, renderMail, type MailData, type MailTemplate } from "./templates";
import type { Mailer } from "./index";

/**
 * Mail through the outbox (ADR-018). enqueueMail() runs in the business transaction; the handler
 * renders the template in the recipient's locale at send time and passes the eventKey to the
 * provider so a retried send is not delivered twice.
 */
export const MAIL_TOPIC = "mail";

export interface MailRequest {
  eventKey: string;
  to: string;
  locale: string;
  template: MailTemplate;
  data?: MailData;
}

export function enqueueMail(tx: PrismaClient | Tx, request: MailRequest, now = new Date()) {
  const { eventKey, ...payload } = request;
  return enqueue(tx, { eventKey, topic: MAIL_TOPIC, payload: { ...payload } }, now);
}

export function mailHandler(mailer: Mailer) {
  return async (row: OutboxRow) => {
    const payload = row.payload as Partial<MailRequest> | null;
    if (!payload?.to || !isMailTemplate(payload.template)) throw new Error("malformed mail payload");
    const rendered = renderMail(payload.template, payload.locale, payload.data ?? {});
    await mailer.send({ to: payload.to, ...rendered, idempotencyKey: row.eventKey });
  };
}
