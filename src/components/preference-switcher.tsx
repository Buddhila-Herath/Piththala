"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { localizedPath } from "@/i18n/locale-path";
import { setLocale, setSurface } from "@/app/actions/preferences";
import { isLocale, localeNames, locales } from "@/i18n/config";
import { SURFACES, type Surface } from "@/lib/preferences";

export function PreferenceSwitcher({ surface }: { surface: Surface }) {
  const locale = useLocale();
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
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
          if (!isLocale(value)) return;
          startTransition(async () => {
            // Remember the choice for unprefixed links, then load the same page in that language (SEO08).
            // A full load, because the shared root layout owns <html lang> and would not re-render.
            await setLocale(value);
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full load intended (above)
            window.location.assign(`${localizedPath(value, pathname)}${window.location.search}`);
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
