import { expect, test } from "@playwright/test";

test("home renders with security headers (F04, P11)", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("language switch moves to the same page in the chosen language (spec p.3, SEO08)", async ({ page }) => {
  await page.goto("/en/marketplace?category=lamps");
  await page.getByLabel("Language").selectOption("si");
  await expect(page).toHaveURL(/\/si\/marketplace\?category=lamps$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  // The choice is remembered: an unprefixed link now opens in Sinhala.
  await page.goto("/journal");
  await expect(page).toHaveURL(/\/si\/journal$/);
});

test("cross-origin API writes are refused (P04)", async ({ request }) => {
  const res = await request.post("/api/v1/health", { headers: { origin: "https://evil.example" } });
  expect(res.status()).toBe(403);
});
