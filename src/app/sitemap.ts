import type { MetadataRoute } from "next";
import { indexablePaths, siteOrigin } from "@/lib/seo";

/**
 * Sitemap of preferred, indexable URLs only (10 SEO10). No lastModified: M1 has no content dates,
 * and guessed dates are worse than none. Product, maker and journal URLs join as they ship.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return indexablePaths().map((path) => ({ url: new URL(path, siteOrigin()).toString() }));
}
