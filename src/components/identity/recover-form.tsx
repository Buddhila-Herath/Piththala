"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { recoverAction } from "@/app/actions/identity";
import { ActionForm, SubmitButton, TextField, useAppForm, useServerAction } from "@/components/forms/form-kit";
import { recoverForm } from "@/lib/domain/identity-forms";
import { SentPanel } from "./auth-card";

/** A013: identical acknowledgement for known and unknown emails. */
export function RecoverForm() {
  const t = useTranslations("auth");
  const [sent, setSent] = useState(false);
  const form = useAppForm(recoverForm, { defaultValues: { email: "" } });
  const { submit, pending, formError } = useServerAction(form, recoverAction, () => setSent(true));
  if (sent) return <SentPanel title={t("recover.sentTitle")} body={t("recover.sentBody")} />;
  const labels = { email: t("fields.email") };
  return (
    <ActionForm form={form} submit={submit} labels={labels} formError={formError}>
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
      <SubmitButton pending={pending}>{t("recover.submit")}</SubmitButton>
    </ActionForm>
  );
}
