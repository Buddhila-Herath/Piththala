import { expect, test } from "@playwright/test";

// 10 SEO08: one URL per language (/en, /si, /ta) with redirects, alternates and protections intact.

/** Redirect target as path + query; Location may be relative. */
const target = (location: string | undefined) => {
  const url = new URL(location ?? "", "http://origin.invalid");
  return url.pathname + url.search;
};

for (const locale of ["en", "si", "ta"] as const) {
  test(`SEO08: /${locale} is served directly in its own language with matching links`, async ({ page }) => {
    const res = await page.goto(`/${locale}`);
    expect(res?.status()).toBe(200);
    expect(res?.request().redirectedFrom()).toBeNull();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical!).pathname).toBe(`/${locale}`);
    for (const alt of ["en", "si", "ta"]) {
      const href = await page.locator(`link[rel="alternate"][hreflang="${alt}"]`).getAttribute("href");
      expect(new URL(href!).pathname).toBe(`/${alt}`);
    }
    const xDefault = await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute("href");
    expect(new URL(xDefault!).pathname).toBe("/en");
    const internal = await page
      .locator('a[href^="/"]:not([href^="/_next"])')
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    expect(internal.length).toBeGreaterThan(0);
    for (const href of internal) expect(href, href).toMatch(new RegExp(`^/${locale}(/|\\?|$)`));
  });

  test(`SEO08/T01: private pages stay protected under /${locale}`, async ({ request }) => {
    for (const path of ["/account", "/account/security", "/shop/overview", "/admin/overview"]) {
      const res = await request.get(`/${locale}${path}`, { maxRedirects: 0 });
      expect(res.status(), path).toBe(401);
      expect(await res.text()).toContain('name="robots" content="noindex');
    }
  });
}

test("SEO08: unprefixed URLs redirect to the browser language, keeping the path and query", async ({ request }) => {
  const res = await request.get("/marketplace?category=lamps", {
    maxRedirects: 0,
    headers: { "accept-language": "ta-LK,ta;q=0.9,en;q=0.5" },
  });
  expect(res.status()).toBe(307);
  expect(target(res.headers()["location"])).toBe("/ta/marketplace?category=lamps");
  expect(res.headers()["vary"]).toContain("Accept-Language");
});

test("SEO08: a saved language preference outranks the browser language", async ({ request }) => {
  const res = await request.get("/", {
    maxRedirects: 0,
    headers: { "accept-language": "ta", cookie: "NEXT_LOCALE=si" },
  });
  expect(res.status()).toBe(307);
  expect(target(res.headers()["location"])).toBe("/si");
});

test("SEO08: unknown languages fall back to English", async ({ request }) => {
  const res = await request.get("/", { maxRedirects: 0, headers: { "accept-language": "fr-FR,de;q=0.8" } });
  expect(target(res.headers()["location"])).toBe("/en");
  expect(target((await request.get("/fr", { maxRedirects: 0 })).headers()["location"])).toBe("/en/fr");
});

test("SEO08/A05: a locale prefix never reaches the API around the proxy checks", async ({ request }) => {
  const res = await request.post("/si/api/v1/health", { headers: { origin: "https://evil.example" } });
  expect(res.status()).toBe(404);
  expect(res.headers()["content-type"]).toContain("application/problem+json");
  expect((await request.get("/en/api/v1/health")).status()).toBe(404);
});

test("SEO08/SEO10: the sitemap lists each indexable page once per language with alternates", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(paths.sort()).toEqual(["/en", "/si", "/ta"]);
  expect(xml.match(/hreflang="(en|si|ta)"/g)?.length).toBe(9);
});
