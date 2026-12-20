import type { Locale } from "@/lib/domain/values";
import { defaultLocale, isLocale, locales } from "./config";

/** Splits `/si/marketplace` into `{ locale: "si", rest: "/marketplace" }`; null when unprefixed. */
export function splitLocalePath(pathname: string): { locale: Locale; rest: string } | null {
  const [, first, ...tail] = pathname.split("/");
  if (!isLocale(first)) return null;
  return { locale: first, rest: `/${tail.join("/")}` };
}

/** Prefixes a route path with a locale: `("si", "/")` → `/si`, `("si", "/bag")` → `/si/bag`. */
export function localizedPath(locale: Locale, path: string): string {
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/**
 * Locale for an unprefixed URL: the saved preference first, then the browser's Accept-Language
 * order, then English (spec p.3).
 */
export function preferredLocale(cookieValue: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { base: tag.toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((x) => x.base && Number.isFinite(x.q) && x.q > 0)
    .sort((a, b) => b.q - a.q);
  return (
    ranked.map((x) => x.base).find((b): b is Locale => (locales as readonly string[]).includes(b)) ?? defaultLocale
  );
}
