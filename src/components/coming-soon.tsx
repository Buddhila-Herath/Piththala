import { getTranslations } from "next-intl/server";

/** Placeholder for routes delivered in later milestones (spec p.14 build sequence). */
export async function ComingSoon({ titleKey, milestone }: { titleKey: string; milestone: number }) {
  const t = await getTranslations();
  return (
    <section className="surface mt-8 flex flex-col gap-2 px-6 py-10">
      <h1 className="font-display text-3xl">{t(titleKey)}</h1>
      <p className="text-muted">
        {t("workspace.comingSoon")} (M{milestone})
      </p>
    </section>
  );
}
