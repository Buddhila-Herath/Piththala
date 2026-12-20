import { defineRouting } from "next-intl/routing";
import { defaultLocale, locales } from "./config";

/**
 * Locale-prefixed URLs (10 SEO08): every page lives at /en, /si or /ta. The proxy rewrites the prefixed
 * URL onto the unprefixed route files and redirects unprefixed URLs to the visitor's preferred locale.
 * The locale cookie is written by the language switcher and the proxy, not by next-intl.
 */
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "always",
  localeCookie: false,
  alternateLinks: false,
});
