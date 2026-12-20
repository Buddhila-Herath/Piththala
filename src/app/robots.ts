import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/seo";

/**
 * robots.txt (10 SEO04). Only the API is excluded from crawling. Private and placeholder pages stay
 * crawlable on purpose so crawlers can read their `noindex`; access control, not robots.txt,
 * protects private content.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
