import { expect, test } from "@playwright/test";

test("HTML responses enforce the preview security baseline", async ({ request }) => {
  const response = await request.get("/login");
  expect(response.ok()).toBe(true);
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("the organizer area redirects guests to the Discord sign-in screen", async ({ page }) => {
  await page.goto("/organizer");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Accedi con Discord" })).toBeVisible();
});

test("an incomplete OAuth callback cannot choose the redirect destination", async ({ request }) => {
  const response = await request.get("/auth/callback?next=https://example.com", { maxRedirects: 0 });
  expect(response.status()).toBe(303);
  expect(response.headers().location).toBe("/login?status=failed");
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("the manual publishing form requires an organizer session", async ({ page }) => {
  await page.goto("/organizer/events/new");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Accedi con Discord" })).toBeVisible();
});

test("the redesigned login presents its recovery and navigation on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/login?status=failed");
  await expect(page.getByRole("heading", { name: "Accedi", exact: true })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Accesso interrotto." }))
    .toHaveText("Accesso interrotto. Riprova con Discord.");
  await expect(page.getByRole("button", { name: "Accedi con Discord" })).toBeInViewport();
  await expect(page.getByText("Il prossimo", { exact: false })).toBeHidden();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: "Torna ai tornei" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Prossimi tornei" })).toBeVisible();
});

test("the desktop login still starts Discord OAuth with the configured callback", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Il prossimo", { exact: false })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navigazione principale" })).toBeVisible();
  const [request] = await Promise.all([
    page.waitForRequest((request) => new URL(request.url()).pathname === "/auth/v1/authorize"),
    page.getByRole("button", { name: "Accedi con Discord" }).press("Enter"),
  ]);
  const authorize = new URL(request.url());
  expect(authorize.searchParams.get("provider")).toBe("discord");
  expect(authorize.searchParams.get("redirect_to")).toBe("http://127.0.0.1:3100/auth/callback");
  expect(authorize.searchParams.get("code_challenge_method")).toBe("s256");
});
