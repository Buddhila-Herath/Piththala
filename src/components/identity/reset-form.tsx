"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { resetAction } from "@/app/actions/identity";
import { ActionForm, SubmitButton, TextField, useAppForm, useServerAction } from "@/components/forms/form-kit";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { resetForm } from "@/lib/domain/identity-forms";
import { SentPanel } from "./auth-card";

/** Consumes a single-use reset link (A03, T04); every session is revoked on success. */
export function ResetForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const [done, setDone] = useState(false);
  const form = useAppForm(resetForm, { defaultValues: { token, password: "", confirm: "" } });
  const { submit, pending, formError } = useServerAction(form, resetAction, () => setDone(true));
  if (done)
    return (
      <div className="flex flex-col gap-4">
        <SentPanel title={t("reset.doneTitle")} body={t("reset.doneBody")} />
        <Link href="/login" className={buttonVariants()}>
          {t("login.submit")}
        </Link>
      </div>
    );
  const labels = { password: t("fields.newPassword"), confirm: t("fields.confirm"), token: t("reset.title") };
  return (
    <ActionForm form={form} submit={submit} labels={labels} formError={formError}>
      <TextField
        form={form}
        name="password"
        label={labels.password}
        hint={t("fields.passwordHint")}
        required
        type="password"
        autoComplete="new-password"
      />
      <TextField
        form={form}
        name="confirm"
        label={labels.confirm}
        required
        type="password"
        autoComplete="new-password"
      />
      <SubmitButton pending={pending}>{t("reset.submit")}</SubmitButton>
    </ActionForm>
  );
}
