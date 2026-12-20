import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/identity/auth-card";
import { VerifyForm } from "@/components/identity/verify-form";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.verify");
  return pageMetadata(await getLocale(), "/verify-email", t("title"));
}

/** Verification link target. Opening it changes nothing; the button confirms (03 A05). */
export default async function Page({ searchParams }: PageProps<"/verify-email">) {
  const t = await getTranslations("auth");
  const token = (await searchParams).token;
  return (
    <AuthCard title={t("verify.title")} intro={t("verify.intro")}>
      {typeof token === "string" && token.length >= 16 ? (
        <VerifyForm token={token} />
      ) : (
        <>
          <p role="alert">{t("verify.missing")}</p>
          <Link href="/login" className={buttonVariants({ variant: "outline" })}>
            {t("login.submit")}
          </Link>
        </>
      )}
    </AuthCard>
  );
}
