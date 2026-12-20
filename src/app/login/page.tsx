import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/identity/auth-card";
import { LoginForm } from "@/components/identity/login-form";
import { Link, redirect } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { currentActor } from "@/modules/identity/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.login");
  return pageMetadata(await getLocale(), "/login", t("title"));
}

/** A011 Sign in (public). A signed-in visitor goes straight to the account. */
export default async function Page({ searchParams }: PageProps<"/login">) {
  const locale = await getLocale();
  if ((await currentActor()).kind === "user") redirect({ href: "/account", locale });
  const t = await getTranslations("auth");
  const next = (await searchParams).next;
  return (
    <AuthCard title={t("login.title")} intro={t("login.intro")}>
      <LoginForm returnTo={typeof next === "string" ? next : undefined} />
      <div className="flex flex-col gap-2 text-sm">
        <Link href="/recover" className="underline">
          {t("login.forgot")}
        </Link>
        <p>
          {t("login.noAccount")}{" "}
          <Link href="/register" className="underline">
            {t("login.register")}
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
