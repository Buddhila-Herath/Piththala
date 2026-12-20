import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Home category data against a known database (09 QA04, 10 SEO02, 11 UX09). CI runs the browser suite
 * twice: once right after migrations (E2E_FIXTURE=empty) and once after `npm run db:seed`
 * (E2E_FIXTURE=seeded). Without the variable these tests are skipped, because the data is unknown.
 */
const fixture = process.env.E2E_FIXTURE;
const messages = (locale: string) =>
  JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) as { home: Record<string, string> };

// Seeded categories (prisma/seed.ts): only categories with a published piece of an active shop show.
const SEEDED = [
  { slug: "lamps", count: "1", name: { en: "Lamps", si: "පහන්", ta: "விளக்குகள்" } },
  { slug: "bowls", count: "1", name: { en: "Bowls", si: "බඳුන්", ta: "கிண்ணங்கள்" } },
] as const;
const HIDDEN = { en: ["Ritual pieces", "Decor"], si: ["පූජා භාණ්ඩ", "අලංකරණ"], ta: ["வழிபாட்டுப் பொருட்கள்", "அலங்காரம்"] };

for (const locale of ["en", "si", "ta"] as const) {
  test.describe(`home categories in ${locale}`, () => {
    test("empty database: an explanatory empty state and no category links", async ({ page }) => {
      test.skip(fixture !== "empty", "Needs E2E_FIXTURE=empty");
      await page.goto(`/${locale}`);
      const section = page.getByRole("region", { name: messages(locale).home.categories });
      await expect(section.getByText(messages(locale).home.emptyCategories)).toBeVisible();
      await expect(section.getByRole("link")).toHaveCount(0);
      await expect(section.getByRole("alert")).toHaveCount(0); // empty is not an error
    });

    test("seeded database: exactly the published categories, translated, counted and linked", async ({
      page,
      request,
    }) => {
      test.skip(fixture !== "seeded", "Needs E2E_FIXTURE=seeded");
      await page.goto(`/${locale}`);
      const section = page.getByRole("region", { name: messages(locale).home.categories });
      await expect(section.getByRole("alert"), "category query failed (error state shown)").toHaveCount(0);
      const links = section.getByRole("link");
      await expect(links).toHaveCount(SEEDED.length);
      for (const [i, c] of SEEDED.entries()) {
        const link = links.nth(i);
        await expect(link).toContainText(c.name[locale]);
        await expect(link).toContainText(c.count);
        await expect(link).toHaveAttribute("href", `/${locale}/marketplace?category=${c.slug}`);
        expect((await request.get(`/${locale}/marketplace?category=${c.slug}`)).status()).toBe(200);
      }
      for (const name of HIDDEN[locale]) await expect(section).not.toContainText(name);
      await expect(section.getByText(messages(locale).home.emptyCategories)).toHaveCount(0);
    });
  });
}
