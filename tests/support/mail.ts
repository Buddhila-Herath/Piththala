import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/**
 * Reads mail written by the capture transport (ADR-018; MAIL_TRANSPORT=capture). The browser suites
 * set MAIL_CAPTURE_DIR to an absolute path so the test process and the standalone server agree.
 */
export const mailDir = () => resolve(process.env.MAIL_CAPTURE_DIR ?? ".data/mail");

export interface CapturedMail {
  id: string;
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
}

async function all(): Promise<CapturedMail[]> {
  const dir = mailDir();
  const names = await readdir(dir).catch(() => [] as string[]);
  const out: CapturedMail[] = [];
  for (const name of names.filter((n) => n.endsWith(".json"))) {
    out.push(JSON.parse(await readFile(join(dir, name), "utf8")) as CapturedMail);
  }
  return out;
}

const addressedTo = (mail: CapturedMail, email: string) =>
  (Array.isArray(mail.to) ? mail.to : [mail.to]).some((to) => to.toLowerCase() === email.toLowerCase());

/** Every captured message for one address. */
export async function mailFor(email: string): Promise<CapturedMail[]> {
  return (await all()).filter((m) => addressedTo(m, email));
}

/** Waits for a message to `email` whose text contains `marker` (delivery runs after the response). */
export async function waitForMail(email: string, marker: string, timeoutMs = 15_000): Promise<CapturedMail[]> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = (await mailFor(email)).filter((m) => m.text.includes(marker));
    if (found.length > 0 || Date.now() > deadline) return found;
    await new Promise((r) => setTimeout(r, 250));
  }
}

/** The first link in a message that points at `path`. */
export function linkIn(mail: CapturedMail, path: string): URL {
  const match = mail.text.match(new RegExp(`https?://\\S+${path.replace(/[/?]/g, "\\$&")}\\S*`));
  if (!match) throw new Error(`No ${path} link in mail ${mail.id}`);
  return new URL(match[0]);
}
