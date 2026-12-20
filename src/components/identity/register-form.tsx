"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { registerAction } from "@/app/actions/identity";
import { ActionForm, SubmitButton, TextField, useAppForm, useServerAction } from "@/components/forms/form-kit";
import { registerForm } from "@/lib/domain/identity-forms";
import type { Locale } from "@/lib/domain/values";
import { SentPanel } from "./auth-card";

/** A010: the same confirmation follows whether or not the email already has an account. */
export function RegisterForm() {
  const t = useTranslations("auth");
  const locale = useLocale() as Locale;
  const [sent, setSent] = useState(false);
  const form = useAppForm(registerForm, { defaultValues: { name: "", email: "", password: "", locale } });
  const { submit, pending, formError } = useServerAction(form, registerAction, () => setSent(true), { locale });
  if (sent) return <SentPanel title={t("register.sentTitle")} body={t("register.sentBody")} />;
  const labels = { name: t("fields.name"), email: t("fields.email"), password: t("fields.password") };
  return (
    <ActionForm form={form} submit={submit} labels={labels} formError={formError}>
      <TextField form={form} name="name" label={labels.name} required autoComplete="name" />
      <TextField
        form={form}
        name="email"
        label={labels.email}
        required
        type="email"
        inputMode="email"
        autoComplete="email"
        spellCheck={false}
      />
      <TextField
        form={form}
        name="password"
        label={labels.password}
        hint={t("fields.passwordHint")}
        required
        type="password"
        autoComplete="new-password"
      />
      <SubmitButton pending={pending}>{t("register.submit")}</SubmitButton>
    </ActionForm>
  );
}
