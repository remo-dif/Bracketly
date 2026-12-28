import { expect, test } from "@playwright/test";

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
