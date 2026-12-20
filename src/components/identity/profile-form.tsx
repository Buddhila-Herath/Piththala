"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { updateProfileAction } from "@/app/actions/identity";
import {
  ActionForm,
  FormNotice,
  SelectField,
  SubmitButton,
  TextField,
  useAppForm,
  useServerAction,
} from "@/components/forms/form-kit";
import { localeNames } from "@/i18n/config";
import { useRouter } from "@/i18n/navigation";
import { profileForm } from "@/lib/domain/identity-forms";
import { LOCALES, type Locale } from "@/lib/domain/values";

interface ProfileProps {
  name: string;
  locale: Locale;
  version: number;
  csrfToken: string;
}

function useProfileForm({ name, locale, version, csrfToken }: ProfileProps) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const form = useAppForm(profileForm, { defaultValues: { name, locale, version } });
  const onSuccess = ({ version: next }: { version: number }) => {
    form.reset({ ...form.getValues(), version: next });
    setNotice(t("account.saved"));
    router.refresh();
  };
  return { t, form, notice, ...useServerAction(form, updateProfileAction, onSuccess, { csrfToken }) };
}

const LANGUAGE_OPTIONS = LOCALES.map((l) => ({ value: l, label: localeNames[l] }));

/** A015: name and language, with the record version for optimistic concurrency (409 when stale). */
export function ProfileForm(props: ProfileProps) {
  const { t, form, notice, submit, pending, formError } = useProfileForm(props);
  const labels = { name: t("fields.name"), locale: t("fields.language") };
  return (
    <ActionForm form={form} submit={submit} labels={labels} formError={formError}>
      <TextField form={form} name="name" label={labels.name} required autoComplete="name" />
      <SelectField form={form} name="locale" label={labels.locale} options={LANGUAGE_OPTIONS} />
      <div className="flex items-center gap-4">
        <SubmitButton pending={pending}>{t("account.save")}</SubmitButton>
        <FormNotice text={notice} />
      </div>
    </ActionForm>
  );
}
