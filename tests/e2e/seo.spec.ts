import { expect, test } from "@playwright/test";

/** 10 SEO01–SEO05, SEO10, SEO13: indexing rules, canonicals, sitemap and private-route protection. */
test("SEO04: robots.txt blocks only the API and points to the sitemap", async ({ request, baseURL }) => {
  const text = await (await request.get("/robots.txt")).text();
  expect(text).toContain("Disallow: /api/");
  expect(text).not.toMatch(/Disallow: \/(account|admin|shop|bag|saved)/); // they rely on noindex instead
  expect(text).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  void baseURL;
});

test("SEO10: the sitemap lists only indexable pages with absolute URLs that return 200", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    expect(url).toMatch(/^https?:\/\//);
    expect(url).not.toMatch(/\/(account|admin|shop|bag|saved|api)\b/);
    const path = new URL(url).pathname;
    expect((await request.get(path)).status()).toBe(200);
  }
});

test("SEO03/SEO05/SEO13: home has a distinct title, one h1, a clean canonical and Open Graph tags", async ({
  page,
}) => {
  await page.goto("/en?utm_source=mail&ref=x");
  await expect(page).toHaveTitle(/Piththala/);
  await expect(page.locator("h1")).toHaveCount(1);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(/^https?:\/\/[^/?#]+\/en$/); // own language; tracking parameters dropped
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Piththala/);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /^https?:\/\//);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "Piththala");
  await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute("content", /noindex/);
});

test("SEO01: placeholder pages are noindex,follow; personal pages noindex,nofollow", async ({ page }) => {
  await page.goto("/en/marketplace");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page).toHaveTitle("Marketplace · Piththala");
  await page.goto("/en/bag");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
});

test("SEO02: home category links point at existing routes", async ({ page, request }) => {
  await page.goto("/");
  for (const href of await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
    const status = (await request.get(href)).status();
    expect([200, 401], `${href} → ${status}`).toContain(status); // 401 = private account link
  }
});
