"use server";

import { z } from "zod";
import {
  changePasswordForm,
  profileForm,
  recoverForm,
  registerForm,
  resetForm,
  signInForm,
  verifyForm,
} from "@/lib/domain/identity-forms";
import { toAppError } from "@/lib/errors";
import { fieldErrorsOf, failed, invalid, isFieldErrorKey, type ActionResult, type FieldErrors } from "@/lib/forms";
import { logger } from "@/lib/logger";
import * as identity from "@/modules/identity/service";

/**
 * Identity Server Actions (A010–A019; ADR-009, ADR-013, ADR-016). Each action parses input with the
 * same schema the form uses, checks the session-bound CSRF token when there is a session, and calls the
 * identity service, which applies policy. Results carry message keys only; internal errors never
 * reach the browser (07 ERR01).
 */
const csrfField = z.object({ csrfToken: z.string().max(128).optional() });

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    const appError = toAppError(err);
    if (appError.code === "INTERNAL") {
      logger.error({ err }, "identity action failed");
      return failed("errors.internal");
    }
    if (appError.code === "VALIDATION" && appError.fieldProblems?.length) {
      const fields: FieldErrors = {};
      for (const p of appError.fieldProblems) fields[p.field] = isFieldErrorKey(p.code) ? p.code : "invalid";
      return {
        ok: false,
        fieldErrors: fields,
        formError: appError.messageKey === "errors.validation" ? undefined : appError.messageKey,
      };
    }
    return failed(appError.messageKey);
  }
}

function parse<S extends z.ZodType>(schema: S, values: unknown): z.output<S> | ActionResult<never> {
  const parsed = schema.safeParse(values);
  return parsed.success ? parsed.data : invalid(fieldErrorsOf(parsed.error));
}

const isResult = (v: unknown): v is ActionResult<never> =>
  typeof v === "object" && v !== null && "ok" in v && (v as { ok: unknown }).ok === false;

async function withCsrf(values: unknown) {
  const { csrfToken } = csrfField.parse(values ?? {});
  await identity.verifyCsrf(csrfToken, "form");
}

export async function registerAction(values: unknown): Promise<ActionResult> {
  const input = parse(registerForm, values);
  if (isResult(input)) return input;
  return run(async () => {
    await identity.register(input);
    return undefined;
  });
}

export async function signInAction(values: unknown, returnTo?: string): Promise<ActionResult<{ returnPath: string }>> {
  const input = parse(signInForm, values);
  if (isResult(input)) return input;
  return run(() => identity.signIn(input, returnTo));
}

export async function recoverAction(values: unknown): Promise<ActionResult> {
  const input = parse(recoverForm, values);
  if (isResult(input)) return input;
  return run(async () => {
    await identity.requestPasswordReset(input);
    return undefined;
  });
}

export async function resetAction(values: unknown): Promise<ActionResult> {
  const input = parse(resetForm, values);
  if (isResult(input)) return input;
  return run(async () => {
    await identity.resetPassword(input);
    return undefined;
  });
}

export async function verifyEmailAction(values: unknown): Promise<ActionResult> {
  const input = parse(verifyForm, values);
  if (isResult(input)) return input;
  return run(async () => {
    await identity.verifyEmail(input.token);
    return undefined;
  });
}

export async function signOutAction(values: unknown): Promise<ActionResult> {
  return run(async () => {
    await withCsrf(values);
    await identity.signOut();
    return undefined;
  });
}

export async function updateProfileAction(values: unknown): Promise<ActionResult<{ version: number }>> {
  const input = parse(profileForm, values);
  if (isResult(input)) return input;
  return run(async () => {
    await withCsrf(values);
    const { version } = await identity.updateProfile(input);
    return { version };
  });
}

export async function changePasswordAction(values: unknown): Promise<ActionResult> {
  const input = parse(changePasswordForm, values);
  if (isResult(input)) return input;
  return run(async () => {
    await withCsrf(values);
    await identity.changePassword(input);
    return undefined;
  });
}

export async function revokeSessionAction(values: unknown): Promise<ActionResult> {
  const input = parse(z.object({ sessionId: z.uuid() }), values);
  if (isResult(input)) return input;
  return run(async () => {
    await withCsrf(values);
    await identity.revokeSession(input.sessionId);
    return undefined;
  });
}
