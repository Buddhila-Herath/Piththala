import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { listHomeCategories } from "@/modules/catalog/service";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { ...pageMetadata(await getLocale(), "/", t("title"), t("description")), title: { absolute: t("title") } };
}

/** Home (spec P01 / A001). Milestone 1 renders the hero and the published category grid. */
export default async function HomePage() {
  const t = await getTranslations("home");
  const ts = await getTranslations("state");
  const categories = await listHomeCategories();

  return (
    <div className="flex flex-col gap-10 pt-8">
      <p role="note" className="surface px-4 py-2 text-sm text-muted">
        {t("simulated")}
      </p>

      <section className="surface grid gap-6 px-6 py-10 sm:px-10 sm:py-14" aria-labelledby="hero-heading">
        <p className="text-sm font-medium uppercase tracking-widest text-brass-600 dark:text-brass-300">
          {t("eyebrow")}
        </p>
        <h1 id="hero-heading" className="max-w-3xl font-display text-4xl leading-tight sm:text-5xl">
          {t("heading")}
        </h1>
        <p className="max-w-2xl text-lg text-muted">{t("lead")}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/marketplace" className={buttonVariants()}>
            {t("browse")}
          </Link>
          <Link href="/sell" className={buttonVariants({ variant: "outline" })}>
            {t("becomeSeller")}
          </Link>
        </div>
      </section>

      <section aria-labelledby="categories-heading" className="flex flex-col gap-4">
        <h2 id="categories-heading" className="font-display text-2xl">
          {t("categories")}
        </h2>
        {categories.state === "error" ? (
          <p role="alert" className="surface px-4 py-6 text-muted">
            {ts("error")}{" "}
            <Link href="/" className="underline">
              {ts("retry")}
            </Link>
          </p>
        ) : categories.items.length === 0 ? (
          <p className="surface px-4 py-6 text-muted">{t("emptyCategories")}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {categories.items.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/marketplace?category=${encodeURIComponent(c.slug)}`}
                  className="surface flex flex-col gap-1 p-4 hover:border-brass-400"
                >
                  <span className="font-medium">{c.name}</span>
                  <span className="text-sm text-muted">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
