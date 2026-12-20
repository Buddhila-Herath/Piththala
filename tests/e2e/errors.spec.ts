import { expect, test } from "@playwright/test";

test("ERR01: proxy rejections are RFC 9457 problems with a traceId", async ({ request }) => {
  const res = await request.post("/api/v1/health", { headers: { origin: "https://evil.example" } });
  expect(res.status()).toBe(403);
  expect(res.headers()["content-type"]).toContain("application/problem+json");
  const body = await res.json();
  expect(body).toMatchObject({
    type: "urn:piththala:problem:forbidden",
    status: 403,
    code: "FORBIDDEN",
    messageKey: "errors.forbidden",
  });
  expect(body.traceId).toBe(res.headers()["x-request-id"]);
});

test("SEO11/ERR02: an unknown page returns a localized 404 with a way back", async ({ page, context }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn't find that page");
  await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();

  await context.addCookies([{ name: "NEXT_LOCALE", value: "ta", url: page.url() }]);
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("அந்தப் பக்கத்தைக் கண்டுபிடிக்க முடியவில்லை");
});
