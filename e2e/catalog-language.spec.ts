import { expect, test } from "@playwright/test";

const eventId = "00000000-0000-4000-8000-000000000001";

test("switches the catalog and event language while preserving links", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/?country=IT");
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await page.locator("summary").filter({ hasText: "IT" }).click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(`${baseURL}/en?country=IT`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "Fighting game tournaments in Italy" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Upcoming tournaments" }).getByText("14 tournaments", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.getByRole("combobox", { name: "Country", exact: true })).toHaveValue("IT");
  await expect(page.getByRole("link", { name: "Reset filters" })).toHaveAttribute("href", "/en");
  await page.getByRole("link", { name: "Tournament details: Torneo di prova a Roma", exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/en/events/${eventId}`);
  await expect(page.getByLabel("Event link")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Register", exact: true })).toHaveAttribute(
    "href", new RegExp(`^/go/${eventId}\\?src=direct&t=`),
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator("summary").filter({ hasText: "EN" }).click();
  await page.getByRole("link", { name: "Italiano" }).click();
  await expect(page).toHaveURL(`${baseURL}/events/${eventId}`);
  await expect(page.getByRole("link", { name: "Iscriviti", exact: true })).toBeVisible();
});

test("keeps English across protected routes and the Discord callback", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.locator("summary").filter({ hasText: "IT" }).click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(`${baseURL}/en`);
  await page.goto("/");
  await expect(page).toHaveURL(`${baseURL}/en`);
  await page.getByRole("link", { name: "Organizer area" }).click();
  await expect(page).toHaveURL(`${baseURL}/en/login`);
  await page.goto("/en/organizer/events/new");
  await expect(page).toHaveURL(`${baseURL}/en/login`);
  const [authorize] = await Promise.all([
    page.waitForRequest((request) => new URL(request.url()).pathname === "/auth/v1/authorize"),
    page.waitForURL((url) => url.pathname === "/auth/v1/authorize", { waitUntil: "commit" }),
    page.getByRole("button", { name: "Sign in with Discord" }).click(),
  ]);
  expect(new URL(authorize.url()).searchParams.get("redirect_to")).toBe(`${baseURL}/auth/callback`);
  const callback = await context.request.get("/auth/callback?error=access_denied", { maxRedirects: 0 });
  expect(callback.headers().location).toBe("/en/login?status=failed");
  await page.goto("/en/login?status=failed");
  await expect(page.getByText("Sign-in was interrupted. Try again with Discord.")).toBeVisible();
  await page.locator("summary").filter({ hasText: "EN" }).click();
  await page.getByRole("link", { name: "Italiano" }).click();
  await expect(page).toHaveURL(`${baseURL}/login?status=failed`);
  await page.goto("/");
  await expect(page).toHaveURL(`${baseURL}/`);
});
