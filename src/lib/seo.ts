import type { Metadata } from "next";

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
  "/account": "private",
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

/** Per-page metadata: distinct title, self-referencing canonical without query strings, robots policy. */
export function pageMetadata(path: RoutePath, title: string, description?: string): Metadata {
  const kind: RouteKind = ROUTES[path];
  return {
    title,
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    // Page openGraph replaces the layout's (shallow merge), so repeat the site-wide fields.
    openGraph: { siteName: "Piththala", type: "website", title, url: path, ...(description ? { description } : {}) },
    robots: kind === "public" ? { index: true, follow: true } : { index: false, follow: kind === "thin" },
  };
}
