import { expect, test } from "@playwright/test";

test("records an in-viewport view and redirects a signed signup link to the stored URL", async ({ page, request }) => {
  await page.goto("/?game=fixture-fighter&date=2035-02-03");
  const details = page.getByRole("link", { name: "Dettagli torneo: Torneo di prova a Roma" });
  const eventId = "00000000-0000-4000-8000-000000000001";
  const readMetrics = async () => (await request.get("http://127.0.0.1:3101/metrics")).json();
  await details.scrollIntoViewIfNeeded();
  await expect.poll(readMetrics).toContainEqual({
    kind: "view", event_id: eventId, src: "catalog", visitor_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
  });

  await details.click();
  const href = await page.getByRole("link", { name: "Iscriviti", exact: true }).getAttribute("href");
  if (!href) throw new Error("Missing signup link.");
  expect(href).toMatch(new RegExp(`^/go/${eventId}\\?src=direct&t=`));
  const redirect = await request.get(`${href}&url=https://invalid.example`, { maxRedirects: 0 });
  expect(redirect.status()).toBe(303);
  expect(redirect.headers().location).toBe("https://example.com/signup");
  expect(redirect.headers()["referrer-policy"]).toBe("no-referrer");
  await expect.poll(readMetrics).toContainEqual({
    kind: "click", event_id: eventId, src: "direct", visitor_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
  });
});

test("unsigned requests can redirect and malformed event IDs are rejected", async ({ request }) => {
  const href = "/go/00000000-0000-4000-8000-000000000001";
  const redirect = await request.get(href, { maxRedirects: 0 });
  expect(redirect.status()).toBe(303);
  expect((await request.head(href)).status()).toBe(204);
  expect((await request.get("/go/not-a-uuid")).status()).toBe(404);
  expect((await request.post("/api/event-views", {
    headers: { Origin: "https://invalid.example" }, data: [],
  })).status()).toBe(403);
});

test("uses the preview protection cookie only for dev preview view tracking", async ({ context, page, baseURL }) => {
  const isDevPreview = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "dev";
  const cookie = "fixture-preview-access=allowed";
  await context.addCookies([{ url: baseURL!, name: "fixture-preview-access", value: "allowed", httpOnly: true }]);
  await page.route("**/api/event-views", async (route) => {
    const headers = await route.request().allHeaders();
    if (isDevPreview && !headers.cookie?.includes(cookie)) {
      await route.fulfill({ status: 401 });
      return;
    }
    await route.continue();
  });

  const catalogView = page.waitForResponse((response) => response.url().endsWith("/api/event-views"));
  await page.goto("/?game=fixture-fighter&date=2035-02-03");
  const details = page.getByRole("link", { name: "Dettagli torneo: Torneo di prova a Roma" });
  await details.scrollIntoViewIfNeeded();
  const catalogResponse = await catalogView;

  const detailView = page.waitForResponse((response) => response.url().endsWith("/api/event-views"));
  await details.click();
  const detailResponse = await detailView;

  for (const response of [catalogResponse, detailResponse]) {
    expect(response.status()).toBe(204);
    const headers = await response.request().allHeaders();
    expect(headers.cookie?.includes(cookie) ?? false).toBe(isDevPreview);
  }
});
