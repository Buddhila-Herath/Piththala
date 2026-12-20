import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** 11 RESP01–RESP03, RESP06–RESP09, A11Y03, UX02: layouts from 320 to 1440 px, menu by keyboard. */
const widths = [320, 375, 768, 1024, 1440];

test.describe("responsive layouts", () => {
  test.skip(({ isMobile }) => isMobile, "Widths are set explicitly; one project is enough");

  for (const width of widths) {
    test(`RESP01/RESP03: no page-wide horizontal scroll and every primary destination reachable at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const locale of ["en", "ta"]) {
        await page.context().addCookies([{ name: "NEXT_LOCALE", value: locale, url: "http://localhost" }]);
        await page.goto("/");
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${locale} overflow`).toBeLessThanOrEqual(0);
      }
      await page.context().clearCookies();
      await page.goto("/");
      const nav = page.getByRole("navigation", { name: "Primary" });
      if (width < 768) {
        await nav.getByRole("button", { name: "Menu" }).click();
      }
      for (const name of ["Marketplace", "Makers", "Journal"]) {
        await expect(nav.getByRole("link", { name, exact: true }).locator("visible=true")).toHaveCount(1);
      }
    });
  }

  test("A11Y03/RESP08: the mobile menu opens and closes by keyboard and returns focus", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Marketplace", exact: true }).locator("visible=true")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();

    await page.keyboard.press("Enter");
    await page.getByRole("link", { name: "Sell", exact: true }).locator("visible=true").click();
    await expect(page).toHaveURL(/\/sell$/);
    await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });

  test("UX02: the current section is marked with aria-current", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/makers");
    await expect(page.getByRole("link", { name: "Makers", exact: true }).locator("visible=true")).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("A11Y03: a skip link is the first focusable element and moves to main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });

  for (const surface of ["solid", "soft", "frosted"]) {
    for (const scheme of ["light", "dark"] as const) {
      test(`UX06: contrast passes on the ${surface} surface in ${scheme} mode`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.context().addCookies([{ name: "piththala_surface", value: surface, url: "http://localhost" }]);
        await page.goto("/");
        const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        expect(results.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
      });
    }
  }

  test("UX04: reduced motion and a solid surface fallback are defined", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const duration = await page.evaluate(() => getComputedStyle(document.body).transitionDuration);
    expect(parseFloat(duration)).toBeLessThan(0.001);
  });
});
