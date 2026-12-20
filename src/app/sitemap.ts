import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { localizedPath } from "@/i18n/locale-path";
import { indexablePaths, languageAlternates, siteOrigin } from "@/lib/seo";

/**
 * Sitemap of preferred, indexable URLs only (10 SEO10): each indexable page once per language, with
 * its hreflang alternates (SEO08). No lastModified: M1 has no content dates, and guessed dates are
 * worse than none. Product, maker and journal URLs join as they ship.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (path: string) => new URL(path, siteOrigin()).toString();
  return indexablePaths().flatMap((path) =>
    locales.map((locale) => ({
      url: absolute(localizedPath(locale, path)),
      alternates: {
        languages: Object.fromEntries(
          Object.entries(languageAlternates(path))
            .filter(([k]) => k !== "x-default")
            .map(([k, v]) => [k, absolute(v)]),
        ),
      },
    })),
  );
}
