"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { setLocale, setSurface } from "@/app/actions/preferences";
import { localeNames, locales } from "@/i18n/config";
import { SURFACES, type Surface } from "@/lib/preferences";

export function PreferenceSwitcher({ surface }: { surface: Surface }) {
  const locale = useLocale();
  const t = useTranslations();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const select = "tap rounded-[var(--radius-inner)] border border-surface-border bg-surface px-2 text-sm";

  return (
    <div className="flex flex-wrap items-center gap-1" aria-busy={pending}>
      <label className="sr-only" htmlFor="pref-locale">
        {t("nav.language")}
      </label>
      <select
        id="pref-locale"
        className={select}
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const value = e.target.value;
          startTransition(async () => {
            await setLocale(value);
            router.refresh();
          });
        }}
      >
        {locales.map((l) => (
          <option key={l} value={l} lang={l}>
            {localeNames[l]}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="pref-surface">
        {t("nav.theme")}
      </label>
      <select
        id="pref-surface"
        className={select}
        value={surface}
        disabled={pending}
        onChange={(e) => {
          const value = e.target.value as Surface;
          document.documentElement.dataset.surface = value;
          startTransition(async () => {
            await setSurface(value);
            router.refresh();
          });
        }}
      >
        {SURFACES.map((s) => (
          <option key={s} value={s}>
            {t(`theme.${s}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
