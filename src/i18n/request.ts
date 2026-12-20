import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "./config";

/**
 * Locale comes from the URL prefix (/en, /si, /ta), passed on by the proxy (10 SEO08). Requests
 * without a prefix (the not-found page for unmatched internal paths) fall back to the saved
 * preference (spec p.3).
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const fromUrl = await requestLocale;
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(fromUrl) ? fromUrl : isLocale(fromCookie) ? fromCookie : defaultLocale;
  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: "Asia/Colombo" };
});
