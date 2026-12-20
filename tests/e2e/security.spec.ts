import { expect, test } from "@playwright/test";

/** 03 A09/T01: private pages are enforced on the server, not only hidden in the UI. */
for (const path of ["/account", "/account/security", "/admin/overview", "/shop/overview"]) {
  test(`T01: a guest gets 401 and noindex on ${path}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(401);
    // Next.js adds noindex for 401/403 and the route policy adds its own; every robots tag must say noindex.
    const robots = await page
      .locator('meta[name="robots"]')
      .evaluateAll((ms) => ms.map((m) => m.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in to continue");
  });
}

test("A05/B04: prefetch headers cannot skip the API origin check", async ({ request }) => {
  const prefetchHeaders: Record<string, string>[] = [{ purpose: "prefetch" }, { "next-router-prefetch": "1" }];
  for (const headers of prefetchHeaders) {
    const res = await request.post("/api/v1/health", { headers: { origin: "https://evil.example", ...headers } });
    expect(res.status()).toBe(403);
  }
});

test("B07/ERR10: a client-supplied request ID is not trusted", async ({ request }) => {
  const res = await request.get("/api/v1/health", { headers: { "x-request-id": "forged <script> id" } });
  const id = res.headers()["x-request-id"];
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
});

test("F05: API responses are not cacheable", async ({ request }) => {
  const res = await request.get("/api/v1/health");
  expect(res.headers()["cache-control"]).toContain("no-store");
});
