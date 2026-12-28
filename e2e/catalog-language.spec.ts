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
  await expect(page.getByRole("combobox", { name: "Country", exact: true })).toHaveValue("IT");
  await expect(page.getByRole("link", { name: "Reset filters" })).toHaveAttribute("href", "/en");
  await page.getByRole("link", { name: "Torneo di prova a Roma", exact: true }).click();
  await expect(page.getByLabel("Event link")).toHaveValue(`${baseURL}/en/events/${eventId}`);
  await expect(page.getByRole("link", { name: "Register", exact: true })).toHaveAttribute(
    "href", new RegExp(`^/go/${eventId}\\?src=direct&t=`),
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator("summary").filter({ hasText: "EN" }).click();
  await page.getByRole("link", { name: "Italiano" }).click();
  await expect(page).toHaveURL(`${baseURL}/events/${eventId}`);
  await expect(page.getByRole("link", { name: "Iscriviti", exact: true })).toBeVisible();
});
