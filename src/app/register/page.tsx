import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/identity/auth-card";
import { RegisterForm } from "@/components/identity/register-form";
import { Link, redirect } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { currentActor } from "@/modules/identity/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.register");
  return pageMetadata(await getLocale(), "/register", t("title"));
}

/** A010 Register (public). */
export default async function Page() {
  const locale = await getLocale();
  if ((await currentActor()).kind === "user") redirect({ href: "/account", locale });
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("register.title")} intro={t("register.intro")}>
      <RegisterForm />
      <p className="text-sm">
        {t("register.haveAccount")}{" "}
        <Link href="/login" className="underline">
          {t("register.signIn")}
        </Link>
      </p>
    </AuthCard>
  );
}
