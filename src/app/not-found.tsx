import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

/** 404 page (07 failure table; 10 SEO11). Next.js sends status 404 and noindex. */
export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <section className="surface mt-8 flex flex-col items-start gap-3 px-6 py-10" aria-labelledby="nf-heading">
      <h1 id="nf-heading" className="font-display text-3xl">
        {t("title")}
      </h1>
      <p className="text-muted">{t("body")}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          {t("home")}
        </Link>
        <Link href="/marketplace" className={buttonVariants()}>
          {t("browse")}
        </Link>
      </div>
    </section>
  );
}
