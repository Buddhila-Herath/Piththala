import { createTranslator } from "use-intl/core";
import { LOCALES, type Locale } from "@/lib/domain/values";
import en from "../../../messages/en.json";
import si from "../../../messages/si.json";
import ta from "../../../messages/ta.json";

/**
 * Localized email templates (ADR-018; owner requirement 8; spec p.3). Copy lives in the `mail`
 * namespace of messages/{en,si,ta}.json, so the locale parity test covers email as well as pages.
 * Message selection (this file) is separate from transport (index.ts).
 *
 * Interpolated values are HTML-escaped, and action links must be absolute http(s) URLs: a template
 * can never carry markup or a javascript: link supplied by a caller.
 */
const MESSAGES = { en, si, ta } as const;

/** Each template, whether it carries an action link, and the placeholders its body needs. */
export const MAIL_TEMPLATES = {
  verifyEmail: { action: true },
  resetPassword: { action: true },
  existingAccount: { action: true },
  passwordChanged: { action: false },
  mfaEnabled: { action: false },
  mfaDisabled: { action: false },
  mfaReset: { action: false },
  backupCodeUsed: { action: false },
  invitation: { action: true },
} as const;

export type MailTemplate = keyof typeof MAIL_TEMPLATES;

export interface MailData {
  name?: string;
  url?: string;
  hours?: number;
  minutes?: number;
  days?: number;
  shop?: string;
}

export interface RenderedMail {
  subject: string;
  text: string;
  html: string;
}

export const isMailTemplate = (value: unknown): value is MailTemplate =>
  typeof value === "string" && Object.hasOwn(MAIL_TEMPLATES, value);

const asLocale = (value: string | null | undefined): Locale =>
  (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : "en";

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

function safeUrl(url: string | undefined): string {
  if (!url) throw new Error("mail template needs a url");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("mail url must be http(s)");
  return parsed.toString();
}

export function renderMail(
  template: MailTemplate,
  localeValue: string | null | undefined,
  data: MailData = {},
): RenderedMail {
  const locale = asLocale(localeValue);
  const t = createTranslator({ locale, messages: MESSAGES[locale], namespace: "mail" });
  const values = {
    name: data.name?.trim() || "",
    shop: data.shop ?? "",
    hours: data.hours ?? 0,
    minutes: data.minutes ?? 0,
    days: data.days ?? 0,
  };
  // next-intl's typed keys are checked against en.json; the template name is a runtime choice here.
  const tr = t as unknown as (key: string, values?: Record<string, string | number>) => string;

  const subject = tr(`${template}.subject`, values);
  const greeting = values.name ? tr("common.greeting", values) : "";
  const body = tr(`${template}.body`, values);
  const url = MAIL_TEMPLATES[template].action ? safeUrl(data.url) : undefined;
  const action = url ? tr(`${template}.action`) : undefined;
  const footer = [tr("common.ignore"), tr("common.noReply"), tr("common.signoff")];

  const text = [greeting, body, url ? `${action}: ${url}` : "", ...footer].filter(Boolean).join("\n\n");

  const e = escapeHtml;
  const html = [
    `<!doctype html><html lang="${locale}"><body style="font-family:sans-serif;line-height:1.5;color:#1f1a14">`,
    greeting ? `<p>${e(greeting)}</p>` : "",
    `<p>${e(body)}</p>`,
    url && action
      ? `<p><a href="${e(url)}" style="display:inline-block;padding:10px 16px;background:#8a5a12;color:#fff;text-decoration:none;border-radius:6px">${e(action)}</a></p>` +
        `<p style="font-size:13px">${e(tr("common.linkHint"))}<br>${e(url)}</p>`
      : "",
    ...footer.map((line) => `<p style="font-size:13px;color:#5c5246">${e(line)}</p>`),
    "</body></html>",
  ].join("");

  return { subject, text, html };
}
