/**
 * catalog service — loads the actor and scope, validates input, applies policy and orchestrates the
 * transaction (spec p.1 "Application services"). Route handlers and server actions call these.
 */
import "server-only";
import { getLocale } from "next-intl/server";
import { logger } from "@/lib/logger";
import { db } from "@/lib/db";
import { activeTopCategories } from "./repository";

export interface HomeCategory {
  id: string;
  slug: string;
  name: string;
  count: number;
}

export type HomeCategories = { state: "ok"; items: HomeCategory[] } | { state: "error"; items: [] };

/**
 * A001 (public): active top-level categories with published counts. Empty categories are hidden
 * (spec p.3). Localized names fall back to the original name.
 */
export async function listHomeCategories(): Promise<HomeCategories> {
  try {
    const locale = await getLocale();
    const items = await activeTopCategories(db, locale);
    return { state: "ok", items: items.filter((c) => c.count > 0) };
  } catch (err) {
    logger.error({ err }, "home categories unavailable");
    return { state: "error", items: [] };
  }
}
