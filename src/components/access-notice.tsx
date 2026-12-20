import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

/** Access-denied state (11 state matrix): a safe next action and nothing about the restricted page. */
export async function AccessNotice({ kind }: { kind: "signIn" | "forbidden" }) {
  const t = await getTranslations("access");
  const auth = await getTranslations("auth.menu");
  return (
    <section className="surface mt-8 flex flex-col items-start gap-3 px-6 py-10" aria-labelledby="access-heading">
      <h1 id="access-heading" className="font-display text-3xl">
        {t(`${kind}Title`)}
      </h1>
      <p className="text-muted">{t(`${kind}Body`)}</p>
      <div className="flex flex-wrap gap-3">
        {kind === "signIn" && (
          <Link href="/login" className={buttonVariants()}>
            {auth("signIn")}
          </Link>
        )}
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          {t("home")}
        </Link>
      </div>
    </section>
  );
}
