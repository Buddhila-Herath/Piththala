import Link from "next/link";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Surface } from "@/lib/preferences";
import { PreferenceSwitcher } from "./preference-switcher";

/** Global navigation (spec P01). Workspace links appear only when backed by grants (milestone 2). */
export async function SiteHeader({ surface }: { surface: Surface }) {
  const t = await getTranslations("nav");
  const iconLinks = [
    { href: "/marketplace", label: t("search"), Icon: Search },
    { href: "/saved", label: t("saved"), Icon: Heart },
    { href: "/bag", label: t("bag"), Icon: ShoppingBag },
    { href: "/account", label: t("account"), Icon: User },
  ];

  return (
    <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
      <nav aria-label="Primary" className="surface mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
        <Link
          href="/"
          className="tap flex items-center font-display text-xl font-semibold text-brass-700 dark:text-brass-300"
        >
          Piththala
        </Link>
        <ul className="hidden items-center gap-1 text-sm md:flex">
          {[
            { href: "/marketplace", label: t("marketplace") },
            { href: "/makers", label: t("makers") },
            { href: "/journal", label: t("journal") },
          ].map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="tap inline-flex items-center rounded-[var(--radius-inner)] px-3 hover:bg-brass-100/40"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-1">
          {iconLinks.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              title={label}
              className="tap inline-flex items-center justify-center rounded-[var(--radius-inner)] hover:bg-brass-100/40"
            >
              <Icon aria-hidden className="size-5" />
            </Link>
          ))}
          <Link
            href="/sell"
            className="tap hidden items-center rounded-[var(--radius-inner)] bg-accent px-4 text-sm font-medium text-accent-foreground sm:inline-flex"
          >
            {t("sell")}
          </Link>
          <PreferenceSwitcher surface={surface} />
        </div>
      </nav>
    </header>
  );
}
