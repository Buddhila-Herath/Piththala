import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/identity/auth-card";
import { RecoverForm } from "@/components/identity/recover-form";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.recover");
  return pageMetadata(await getLocale(), "/recover", t("title"));
}

/** A013 Recover access (public). */
export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("recover.title")} intro={t("recover.intro")}>
      <RecoverForm />
      <Link href="/login" className="text-sm underline">
        {t("recover.back")}
      </Link>
    </AuthCard>
  );
}
