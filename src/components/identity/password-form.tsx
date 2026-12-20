"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { changePasswordAction } from "@/app/actions/identity";
import {
  ActionForm,
  FormNotice,
  SubmitButton,
  TextField,
  useAppForm,
  useServerAction,
} from "@/components/forms/form-kit";
import { useRouter } from "@/i18n/navigation";
import { changePasswordForm } from "@/lib/domain/identity-forms";

function usePasswordForm(csrfToken: string) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const form = useAppForm(changePasswordForm, { defaultValues: { currentPassword: "", newPassword: "", confirm: "" } });
  const onSuccess = () => {
    form.reset();
    setNotice(t("security.passwordChanged"));
    router.refresh();
  };
  return { t, form, notice, ...useServerAction(form, changePasswordAction, onSuccess, { csrfToken }) };
}

/** A017: change password; other sessions are revoked by the server. */
export function PasswordForm({ csrfToken }: { csrfToken: string }) {
  const { t, form, notice, submit, pending, formError } = usePasswordForm(csrfToken);
  const labels = {
    currentPassword: t("fields.currentPassword"),
    newPassword: t("fields.newPassword"),
    confirm: t("fields.confirm"),
  };
  const password = { form, required: true, type: "password" } as const;
  return (
    <ActionForm form={form} submit={submit} labels={labels} formError={formError}>
      <TextField {...password} name="currentPassword" label={labels.currentPassword} autoComplete="current-password" />
      <TextField
        {...password}
        name="newPassword"
        label={labels.newPassword}
        hint={t("fields.passwordHint")}
        autoComplete="new-password"
      />
      <TextField {...password} name="confirm" label={labels.confirm} autoComplete="new-password" />
      <div className="flex items-center gap-4">
        <SubmitButton pending={pending}>{t("security.password")}</SubmitButton>
        <FormNotice text={notice} />
      </div>
    </ActionForm>
  );
}
