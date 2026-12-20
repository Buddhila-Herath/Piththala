import { z } from "zod";
import { MAX_EMAIL_LENGTH, MAX_NAME_LENGTH, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./limits";
import { LOCALES } from "./values";

/**
 * Identity form contracts (ADR-009; 08 FORM01–FORM04). One schema per form, used by React Hook Form in
 * the browser and parsed again on the server, which decides. Messages are `forms.errors.*` keys.
 * Passwords are never trimmed or case-folded (FORM03). The breached-password check runs on the server
 * only (src/lib/security/password-policy.ts).
 */
const email = z.email({ error: "email" }).max(MAX_EMAIL_LENGTH, { error: "tooLong" });
const name = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(MAX_NAME_LENGTH, { error: "tooLong" });
const newPassword = z
  .string({ error: "required" })
  .min(MIN_PASSWORD_LENGTH, { error: "passwordLength" })
  .max(MAX_PASSWORD_LENGTH, { error: "passwordLength" });
const anyPassword = z
  .string({ error: "required" })
  .min(1, { error: "required" })
  .max(MAX_PASSWORD_LENGTH, { error: "tooLong" });
const token = z.string({ error: "invalid" }).min(16, { error: "invalid" }).max(512, { error: "invalid" });

export const registerForm = z.object({ name, email, password: newPassword, locale: z.enum(LOCALES).default("en") });
export const signInForm = z.object({ email, password: anyPassword });
export const recoverForm = z.object({ email });
export const verifyForm = z.object({ token });

export const resetForm = z
  .object({ token, password: newPassword, confirm: z.string({ error: "required" }) })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "passwordMismatch" });

export const changePasswordForm = z
  .object({ currentPassword: anyPassword, newPassword, confirm: z.string({ error: "required" }) })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], error: "passwordMismatch" });

export const profileForm = z.object({
  name,
  locale: z.enum(LOCALES, { error: "invalid" }),
  version: z.coerce.number().int().min(1),
});

/** Internal return paths only (A011, 03 P05); anything else becomes the account page. */
export const returnPath = z.string().max(512).optional();
