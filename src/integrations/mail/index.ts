import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Resend } from "resend";
import { env, mailTransport } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Mail transport (ADR-018; spec p.1 "External adapters"). MAIL_TRANSPORT selects:
 *
 * - console: development sink, prints the message so verification and reset links can be followed.
 * - capture: writes each message as JSON to MAIL_CAPTURE_DIR for local and CI browser tests; never
 *   delivers. Refused in production by env validation.
 * - resend:  real delivery. Hosted configuration waits for the owner's confirmation (D10).
 *
 * Callers do not send directly: they enqueue through the outbox (src/integrations/mail/outbox.ts), so
 * a mail failure can never undo a business transaction.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Provider-side de-duplication of retries (the outbox eventKey). */
  idempotencyKey?: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<{ id: string }>;
}

class ConsoleMailer implements Mailer {
  async send(message: MailMessage) {
    const id = `dev-${crypto.randomUUID()}`;
    logger.info({ mailId: id, subject: message.subject }, "mail (console sink)");
    console.info(
      `\n──── mail ${id} ────\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n────────────\n`,
    );
    return { id };
  }
}

export class CaptureMailer implements Mailer {
  constructor(private readonly dir: string) {}
  async send(message: MailMessage) {
    const id = `capture-${Date.now()}-${crypto.randomUUID()}`;
    const dir = resolve(this.dir);
    await mkdir(dir, { recursive: true });
    const { to, subject, text, html } = message;
    await writeFile(join(dir, `${id}.json`), JSON.stringify({ id, to, subject, text, html }, null, 2), {
      flag: "wx",
    });
    logger.info({ mailId: id, subject }, "mail (captured)");
    return { id };
  }
}

class ResendMailer implements Mailer {
  private client: Resend;
  constructor(
    apiKey: string,
    private from: string,
  ) {
    this.client = new Resend(apiKey);
  }
  async send(message: MailMessage) {
    const { data, error } = await this.client.emails.send(
      {
        from: this.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
      },
      message.idempotencyKey ? { idempotencyKey: message.idempotencyKey } : undefined,
    );
    if (error || !data) throw new Error(`mail send failed: ${error?.name ?? "unknown"}`);
    return { id: data.id };
  }
}

let mailer: Mailer | undefined;

export function getMailer(): Mailer {
  if (mailer) return mailer;
  const e = env();
  const transport = mailTransport(e);
  if (transport === "resend") mailer = new ResendMailer(e.RESEND_API_KEY!, e.MAIL_FROM);
  else if (transport === "capture") mailer = new CaptureMailer(e.MAIL_CAPTURE_DIR);
  else mailer = new ConsoleMailer();
  return mailer;
}

/** Test seam: replace the transport (unit and DB tests use an in-memory mailer). */
export function setMailerForTests(next: Mailer | undefined) {
  mailer = next;
}
