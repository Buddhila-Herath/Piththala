import type { Metadata } from "next";
import { defaultLocale, isLocale, locales } from "@/i18n/config";
import { localizedPath } from "@/i18n/locale-path";

/**
 * Search policy for every route (10 SEO01–SEO04). One table decides what is indexable, what goes in
 * the sitemap and what carries `noindex`. Private routes also enforce access on the server
 * (`guardPage`), and they stay crawlable in robots.txt so crawlers can read their `noindex` (SEO04).
 *
 *   public    – canonical, indexable, listed in the sitemap
 *   thin      – public but placeholder content until its milestone ships: `noindex, follow`
 *   personal  – per-visitor pages (bag, saved): `noindex, nofollow`
 *   private   – signed-in workspaces: 401/403 + `noindex` from Next.js, also `noindex` here
 */
export type RouteKind = "public" | "thin" | "personal" | "private";

export const ROUTES = {
  "/": "public",
  "/marketplace": "thin",
  "/makers": "thin",
  "/journal": "thin",
  "/sell": "thin",
  "/bag": "personal",
  "/saved": "personal",
  "/login": "personal",
  "/register": "personal",
  "/recover": "personal",
  "/reset-password": "personal",
  "/verify-email": "personal",
  "/account": "private",
  "/account/security": "private",
  "/shop/overview": "private",
  "/admin/overview": "private",
} as const satisfies Record<string, RouteKind>;

export type RoutePath = keyof typeof ROUTES;

/** Canonical origin from APP_URL (validated in env.ts; read here because metadata runs at build too). */
export function siteOrigin(): string {
  return new URL(process.env.APP_URL ?? "http://localhost:3000").origin;
}

export function indexablePaths(): RoutePath[] {
  return (Object.keys(ROUTES) as RoutePath[]).filter((p) => ROUTES[p] === "public");
}

/** hreflang alternates for a route: one URL per locale plus x-default (English) (10 SEO08). */
export function languageAlternates(path: RoutePath): Record<string, string> {
  const entries = locales.map((l) => [l, localizedPath(l, path)] as const);
  return { ...Object.fromEntries(entries), "x-default": localizedPath(defaultLocale, path) };
}

/**
 * Per-page metadata: distinct title, self-referencing canonical in the page's own language without
 * query strings, hreflang alternates for indexable pages, and the robots policy.
 */
export function pageMetadata(locale: string, path: RoutePath, title: string, description?: string): Metadata {
  const kind: RouteKind = ROUTES[path];
  const url = localizedPath(isLocale(locale) ? locale : defaultLocale, path);
  return {
    title,
    ...(description ? { description } : {}),
    alternates: { canonical: url, ...(kind === "public" ? { languages: languageAlternates(path) } : {}) },
    // Page openGraph replaces the layout's (shallow merge), so repeat the site-wide fields.
    openGraph: { siteName: "Piththala", type: "website", title, url, ...(description ? { description } : {}) },
    robots: kind === "public" ? { index: true, follow: true } : { index: false, follow: kind === "thin" },
  };
}
