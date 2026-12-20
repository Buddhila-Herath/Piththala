"use client";

import { Link, usePathname } from "@/i18n/navigation";
import type { ComponentProps } from "react";

/** A navigation link that marks the current page with aria-current (11 UX02, A11Y07). */
export function NavLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  const current = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  return <Link href={href} aria-current={current ? "page" : undefined} {...props} />;
}
