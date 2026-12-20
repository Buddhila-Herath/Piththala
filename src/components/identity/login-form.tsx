"use client";

import { useTranslations } from "next-intl";
import { signInAction } from "@/app/actions/identity";
import { ActionForm, SubmitButton, TextField, useAppForm, useServerAction } from "@/components/forms/form-kit";
import { useRouter } from "@/i18n/navigation";
import { signInForm } from "@/lib/domain/identity-forms";

/** A011: password sign-in. The server returns an internal path only (P11). */
export function LoginForm({ returnTo }: { returnTo?: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const form = useAppForm(signInForm, { defaultValues: { email: "", password: "" } });
  const { submit, pending, formError } = useServerAction(
    form,
    (values) => signInAction(values, returnTo),
    ({ returnPath }) => {
      router.replace(returnPath);
      router.refresh();
    },
  );
  const labels = { email: t("fields.email"), password: t("fields.password") };
  return (
    <ActionForm form={form} submit={submit} labels={labels} formError={formError}>
      <TextField
        form={form}
        name="email"
        label={labels.email}
        required
        type="email"
        inputMode="email"
        autoComplete="username"
        spellCheck={false}
      />
      <TextField
        form={form}
        name="password"
        label={labels.password}
        required
        type="password"
        autoComplete="current-password"
      />
      <SubmitButton pending={pending}>{t("login.submit")}</SubmitButton>
    </ActionForm>
  );
}
