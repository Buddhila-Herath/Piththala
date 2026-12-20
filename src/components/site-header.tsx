import { Link } from "@/i18n/navigation";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Surface } from "@/lib/preferences";
import { currentActor, formCsrfToken, workspacesOf } from "@/modules/identity/service";
import { AccountMenu } from "./account-menu";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";
import { PreferenceSwitcher } from "./preference-switcher";

const ICON_LINK = "tap inline-flex items-center justify-center rounded-[var(--radius-inner)] hover:bg-brass-100/40";

function IconLink({ href, label, Icon }: { href: string; label: string; Icon: typeof User }) {
  return (
    <Link href={href} aria-label={label} title={label} className={ICON_LINK}>
      <Icon aria-hidden className="size-5" />
    </Link>
  );
}

function PrimaryLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <ul className="hidden items-center gap-1 text-sm md:flex">
      {links.map((l) => (
        <li key={l.href}>
          <NavLink
            href={l.href}
            className="tap inline-flex items-center rounded-[var(--radius-inner)] px-3 hover:bg-brass-100/40 aria-[current=page]:font-semibold aria-[current=page]:underline underline-offset-4"
          >
            {l.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

/** Global navigation (spec P01). Workspace links appear only when backed by server grants (ADR-017). */
export async function SiteHeader({ surface }: { surface: Surface }) {
  const [t, tm, actor] = await Promise.all([getTranslations("nav"), getTranslations("auth.menu"), currentActor()]);
  const primaryLinks = [
    { href: "/marketplace", label: t("marketplace") },
    { href: "/makers", label: t("makers") },
    { href: "/journal", label: t("journal") },
  ];
  const iconLinks = [
    { href: "/marketplace", label: t("search"), Icon: Search },
    { href: "/saved", label: t("saved"), Icon: Heart },
    { href: "/bag", label: t("bag"), Icon: ShoppingBag },
  ];
  const account = actor.kind === "user" ? await accountMenu(actor, tm) : null;

  return (
    <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
      <nav
        aria-label={t("primary")}
        className="surface relative mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2"
      >
        <Link
          href="/"
          className="tap flex items-center font-display text-xl font-semibold text-brass-700 dark:text-brass-300"
        >
          Piththala
        </Link>
        <PrimaryLinks links={primaryLinks} />
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
          {iconLinks.map((l) => (
            <IconLink key={l.href} {...l} />
          ))}
          {account ?? <IconLink href="/login" label={tm("signIn")} Icon={User} />}
          <Link
            href="/sell"
            className="tap hidden items-center rounded-[var(--radius-inner)] bg-accent px-4 text-sm font-medium text-accent-foreground sm:inline-flex"
          >
            {t("sell")}
          </Link>
          <PreferenceSwitcher surface={surface} />
          <MobileMenu label={t("menu")} links={[...primaryLinks, { href: "/sell", label: t("sell") }]} />
        </div>
      </nav>
    </header>
  );
}

type MenuTranslator = Awaited<ReturnType<typeof getTranslations<"auth.menu">>>;

async function accountMenu(actor: Awaited<ReturnType<typeof currentActor>>, tm: MenuTranslator) {
  const [workspaces, csrfToken] = await Promise.all([workspacesOf(actor), formCsrfToken()]);
  return (
    <AccountMenu
      label={tm("label")}
      links={[
        { href: "/account", label: tm("account") },
        { href: "/account/security", label: tm("security") },
      ]}
      workspacesLabel={tm("workspaces")}
      workspaces={workspaces.map((w) => ({
        href: w.kind === "platform" ? "/admin/overview" : "/shop/overview",
        label: w.kind === "platform" ? tm("admin") : w.name,
      }))}
      signOut={{ label: tm("signOut"), csrfToken: csrfToken ?? "" }}
    />
  );
}
