import type { ZodError } from "zod";

/**
 * Form contract shared by Server Actions and the client form kit (ADR-009; 08 FORM01, FORM07, FORM13).
 *
 * - Zod schemas name their messages with keys from the `forms.errors` namespace, e.g.
 *   `z.email({ error: "email" })`. One schema validates in the browser and again on the server.
 * - A Server Action returns ActionResult. Field errors are message keys keyed by field path, so the
 *   browser shows the same localized message whichever side rejected the input.
 * - Unknown messages become "invalid": raw validator text never reaches the user.
 */
export const FIELD_ERROR_KEYS = [
  "required",
  "email",
  "invalid",
  "tooLong",
  "passwordLength",
  "passwordCommon",
  "passwordMismatch",
  "code",
] as const;
export type FieldErrorKey = (typeof FIELD_ERROR_KEYS)[number];

export const isFieldErrorKey = (value: unknown): value is FieldErrorKey =>
  typeof value === "string" && (FIELD_ERROR_KEYS as readonly string[]).includes(value);

export type FieldErrors = Record<string, FieldErrorKey>;

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; formError?: string; fieldErrors?: FieldErrors };

/** First problem per field, as a message key. */
export function fieldErrorsOf(error: ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path.join(".") || "_";
    if (out[field]) continue;
    out[field] = isFieldErrorKey(issue.message) ? issue.message : issue.code === "too_big" ? "tooLong" : "invalid";
  }
  return out;
}

export const invalid = (fieldErrors: FieldErrors): ActionResult<never> => ({ ok: false, fieldErrors });
export const failed = (formError: string): ActionResult<never> => ({ ok: false, formError });
