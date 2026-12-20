import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ProfileForm } from "@/components/identity/profile-form";
import { SignOutButton } from "@/components/identity/session-actions";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { guardPage } from "@/lib/authz/page-guard";
import { isLocale } from "@/i18n/config";
import { pageMetadata } from "@/lib/seo";
import { identityPolicy } from "@/modules/identity/policy";
import { currentActor, formCsrfToken, me } from "@/modules/identity/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageMetadata(await getLocale(), "/account", t("nav.account"));
}

type Account = Awaited<ReturnType<typeof me>>;
type T = Awaited<ReturnType<typeof getTranslations<"auth">>>;

function Stats({ account, t }: { account: Account; t: T }) {
  const stats = [
    { label: t("account.orders"), value: account.orders },
    { label: t("account.savedPieces"), value: account.saved },
    { label: t("account.unread"), value: account.unread },
  ];
  return (
    <dl className="grid grid-cols-3 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="surface px-4 py-3">
          <dt className="text-sm text-muted">{s.label}</dt>
          <dd className="text-2xl font-semibold">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Workspaces({ account, t }: { account: Account; t: T }) {
  return (
    <section className="surface flex flex-col gap-4 px-6 py-6" aria-labelledby="workspaces-heading">
      <h2 id="workspaces-heading" className="text-xl font-medium">
        {t("account.workspaces")}
      </h2>
      {account.workspaces.length === 0 ? (
        <p className="text-muted">{t("account.noWorkspaces")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {account.workspaces.map((w) => (
            <li key={`${w.kind}-${w.id}`} className="flex items-center justify-between gap-3">
              <span>
                {w.kind === "platform" ? t("menu.admin") : w.name}
                {w.role ? <span className="ml-2 text-sm text-muted">{t(`account.role.${w.role}`)}</span> : null}
              </span>
              <Link href={w.kind === "platform" ? "/admin/overview" : "/shop/overview"} className="underline">
                {t("account.open")}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/account/security" className={buttonVariants({ variant: "outline" })}>
        {t("account.security")}
      </Link>
    </section>
  );
}

/** A014 Open account and A015 Save profile (self). */
export default async function Page() {
  guardPage(await currentActor(), identityPolicy.openAccount());
  const [t, account, csrfToken] = await Promise.all([getTranslations("auth"), me(), formCsrfToken()]);
  return (
    <div className="mt-8 flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">{t("account.title")}</h1>
          <p className="text-muted">
            {t("account.email")}: <span dir="ltr">{account.email}</span> ·{" "}
            {account.verified ? t("account.verified") : t("account.unverified")}
          </p>
        </div>
        <SignOutButton csrfToken={csrfToken!} label={t("menu.signOut")} />
      </header>
      <Stats account={account} t={t} />
      <div className="grid gap-6 md:grid-cols-2">
        <section className="surface flex flex-col gap-4 px-6 py-6" aria-labelledby="profile-heading">
          <h2 id="profile-heading" className="text-xl font-medium">
            {t("account.profile")}
          </h2>
          <ProfileForm
            name={account.name}
            locale={isLocale(account.locale) ? account.locale : "en"}
            version={account.version}
            csrfToken={csrfToken!}
          />
        </section>
        <Workspaces account={account} t={t} />
      </div>
    </div>
  );
}
