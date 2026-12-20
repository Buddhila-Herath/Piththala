import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/identity/auth-card";
import { ResetForm } from "@/components/identity/reset-form";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.reset");
  return pageMetadata(await getLocale(), "/reset-password", t("title"));
}

/** Reset link target (A013). The token is checked and consumed only when the form is submitted. */
export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const t = await getTranslations("auth");
  const token = (await searchParams).token;
  return (
    <AuthCard title={t("reset.title")}>
      {typeof token === "string" && token.length >= 16 ? (
        <ResetForm token={token} />
      ) : (
        <>
          <p role="alert">{t("reset.missing")}</p>
          <Link href="/recover" className={buttonVariants({ variant: "outline" })}>
            {t("reset.request")}
          </Link>
        </>
      )}
    </AuthCard>
  );
}
