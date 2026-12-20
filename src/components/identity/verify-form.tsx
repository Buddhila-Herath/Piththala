"use client";

import { useTranslations } from "next-intl";
import { verifyEmailAction } from "@/app/actions/identity";
import { ActionForm, SubmitButton, useAppForm, useServerAction } from "@/components/forms/form-kit";
import { useRouter } from "@/i18n/navigation";
import { verifyForm } from "@/lib/domain/identity-forms";

/**
 * Email confirmation by POST: opening the link changes nothing, so mail scanners that prefetch links
 * cannot consume the token (03 A05 "no state change on GET").
 */
export function VerifyForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const form = useAppForm(verifyForm, { defaultValues: { token } });
  const { submit, pending, formError } = useServerAction(form, verifyEmailAction, () => {
    router.replace("/account");
    router.refresh();
  });
  return (
    <ActionForm form={form} submit={submit} labels={{ token: t("verify.title") }} formError={formError}>
      <SubmitButton pending={pending}>{t("verify.submit")}</SubmitButton>
    </ActionForm>
  );
}
