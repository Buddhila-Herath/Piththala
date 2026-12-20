import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * 11 A11Y01–A11Y07, UX05/UX06 and 09 QA07: automated WCAG 2.2 A/AA scan of each M1 page template in
 * all three languages. Automated scans find a subset of issues; manual checks are recorded in the
 * compliance register.
 */
const pages = [
  "/",
  "/marketplace",
  "/account",
  "/no-such-page",
  // M2 Phase 3 identity pages (the token pages show their incomplete-link state without a token).
  "/login",
  "/register",
  "/recover",
  "/reset-password",
  "/verify-email",
];
const locales = ["en", "si", "ta"] as const;

for (const locale of locales) {
  for (const path of pages) {
    test(`axe: no serious or critical violations on ${path} (${locale})`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "NEXT_LOCALE", value: locale, url: baseURL! }]);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
}
