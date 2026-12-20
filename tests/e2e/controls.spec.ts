import { expect, test } from "@playwright/test";

/** Checks for M1 controls that previously rested on review alone (register rows named per test). */

test("04 K01/03 F05: personal and private pages are never stored by shared caches", async ({ request }) => {
  for (const path of [
    "/en/bag",
    "/en/saved",
    "/en/account",
    "/en/account/security",
    "/en/login",
    "/en/reset-password",
    "/en/shop/overview",
    "/en/admin/overview",
  ]) {
    const cacheControl = (await request.get(path, { maxRedirects: 0 })).headers()["cache-control"] ?? "";
    expect(cacheControl, path).toMatch(/no-store|private/);
    expect(cacheControl, path).not.toMatch(/\bpublic\b|s-maxage/);
  }
  expect((await request.get("/api/v1/health")).headers()["cache-control"]).toBe("no-store");
});

test("06 API03: GET is safe and the read-only health resource refuses other methods", async ({ request, baseURL }) => {
  const first = await request.get("/api/v1/health");
  const second = await request.get("/api/v1/health");
  expect([first.status(), second.status()]).toEqual([200, 200]);
  expect(Object.keys(await first.json()).sort()).toEqual(Object.keys(await second.json()).sort());
  // The proxy allows writes only from APP_URL, so send that origin to reach the route itself.
  const sameOrigin = { origin: new URL(process.env.APP_URL ?? baseURL!).origin };
  for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
    const res = await request.fetch("/api/v1/health", { method, headers: sameOrigin });
    expect(res.status(), method).toBe(405);
  }
  expect(first.url()).toMatch(/\/api\/v1\//); // URL major version
});

for (const locale of ["en", "si", "ta"]) {
  test(`10 SEO15: home has one clear main heading, meaningful subheadings and a snippet in ${locale}`, async ({
    page,
  }) => {
    await page.goto(`/${locale}`);
    const h1 = page.locator("h1");
    await expect(h1).toHaveCount(1);
    expect((await h1.innerText()).trim().length).toBeGreaterThan(3);
    const h2s = (await page.locator("main h2").allInnerTexts()).map((t) => t.trim());
    expect(h2s.length).toBeGreaterThan(0);
    for (const text of h2s) expect(text.length, `h2 "${text}"`).toBeGreaterThan(3);
    expect(new Set(h2s).size).toBe(h2s.length); // no repeated subheadings
    const title = await page.title();
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(title.length).toBeGreaterThan(10);
    expect(description?.trim().length ?? 0).toBeGreaterThan(30);
    expect(description).not.toBe(title);
  });
}

test.describe("11 UX13 / A11Y03 at mobile width", () => {
  test.skip(({ isMobile }) => isMobile, "Viewport is set explicitly");

  test("UX13: tap, focus and type tokens apply; primary touch controls are at least 44×44 CSS px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/en");
    const nav = page.getByRole("navigation", { name: "Primary" });
    const controls = nav.locator("a:visible, button:visible, select:visible");
    const count = await controls.count();
    expect(count).toBeGreaterThan(4);
    for (let i = 0; i < count; i++) {
      const box = (await controls.nth(i).boundingBox())!;
      const name = await controls.nth(i).evaluate((el) => el.getAttribute("aria-label") ?? el.textContent ?? el.id);
      expect(box.height, `${name} height`).toBeGreaterThanOrEqual(44);
      expect(box.width, `${name} width`).toBeGreaterThanOrEqual(44);
    }
    // Focus token: a visible outline of at least 2 px on keyboard focus.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const s = getComputedStyle(document.activeElement!);
      return { width: parseFloat(s.outlineWidth), style: s.outlineStyle };
    });
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThanOrEqual(2);
    // Typography and spacing tokens: body text is at least 16 px.
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize))).toBeGreaterThanOrEqual(16);
  });

  test("A11Y03 (2.4.11): the sticky header never fully hides the focused element", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 640 });
    await page.goto("/en");
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      const state = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        // Skip the moments focus sits on the document itself (before the first stop, after the last).
        if (!el || el === document.body || el === document.documentElement || el.closest("header")) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        // Probe the centre and the four inset corners: is any part of the element on top?
        const points = [
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.left + 2, r.top + 2],
          [r.right - 2, r.top + 2],
          [r.left + 2, r.bottom - 2],
          [r.right - 2, r.bottom - 2],
        ];
        const visible = points.some(([x, y]) => {
          const hit = document.elementFromPoint(x, y);
          return hit !== null && (hit === el || el.contains(hit));
        });
        return { visible, label: el.textContent?.trim().slice(0, 30) };
      });
      if (state) expect(state.visible, `${state.label} fully hidden`).toBe(true);
    }
  });
});

test("04 F16: fonts are self-hosted WOFF2 with swap and metric fallbacks; Sinhala and Tamil faces load", async ({
  page,
}) => {
  for (const [locale, script] of [
    ["si", "Sinhala"],
    ["ta", "Tamil"],
  ] as const) {
    await page.goto(`/${locale}`);
    await page.evaluate(() => document.fonts.ready);
    const faces = await page.evaluate(() =>
      [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules].filter((r) => r instanceof CSSFontFaceRule).map((r) => (r as CSSFontFaceRule).cssText),
      ),
    );
    const remote = faces.filter((f) => f.includes("url("));
    expect(remote.length).toBeGreaterThan(0);
    for (const face of remote) {
      expect(face).toMatch(/format\("woff2"\)|\.woff2/);
      expect(face).toMatch(/font-display: swap/);
      expect(face).not.toMatch(/https?:\/\//); // self-hosted
    }
    expect(
      faces.some((f) => /size-adjust/.test(f)),
      "metric fallback",
    ).toBe(true);
    const loaded = await page.evaluate(
      (s) => [...document.fonts].some((f) => f.family.includes(s) && f.status === "loaded"),
      script,
    );
    expect(loaded, `${script} face loaded`).toBe(true);
  }
});
