import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Mail adapter (spec p.1 "External adapters"). Resend when RESEND_API_KEY is set, otherwise a
 * development console sink. Callers should enqueue mail through the outbox so a mail failure can
 * never undo a business transaction (spec p.9 "Notifications").
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<{ id: string }>;
}

class ConsoleMailer implements Mailer {
  async send(message: MailMessage) {
    const id = `dev-${crypto.randomUUID()}`;
    // Development sink only: show the full message so links (verification, reset) can be followed.
    logger.info({ mailId: id, to: message.to, subject: message.subject }, "mail (console sink)");
    console.info(
      `\n──── mail ${id} ────\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n────────────\n`,
    );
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
    const { data, error } = await this.client.emails.send({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    });
    if (error || !data) throw new Error(`mail send failed: ${error?.name ?? "unknown"}`);
    return { id: data.id };
  }
}

let mailer: Mailer | undefined;

export function getMailer(): Mailer {
  if (mailer) return mailer;
  const { RESEND_API_KEY, MAIL_FROM, NODE_ENV } = env();
  if (RESEND_API_KEY) mailer = new ResendMailer(RESEND_API_KEY, MAIL_FROM);
  else if (NODE_ENV === "production") throw new Error("RESEND_API_KEY is required in production");
  else mailer = new ConsoleMailer();
  return mailer;
}
