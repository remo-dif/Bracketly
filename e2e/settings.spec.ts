import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

for (const { prefix, width, title, dashboardLink, theme, language, alternate, nextTitle, deletion } of [
  { prefix: "", width: 360, title: "Impostazioni", dashboardLink: "Apri impostazioni", theme: "Tema",
    language: "English", alternate: "/en", nextTitle: "Settings", deletion: "Delete account" },
  { prefix: "/en", width: 1440, title: "Settings", dashboardLink: "Open settings", theme: "Theme",
    language: "Italiano", alternate: "", nextTitle: "Impostazioni", deletion: "Cancella account" },
]) {
  test(`settings preserve preferences and link to account deletion at ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${prefix}/organizer/settings`);
    await expect(page).toHaveURL(new RegExp(`${prefix}/login$`));
    await signInFixture(context, baseURL!);
    await page.goto(`${prefix}/organizer`);
    await page.getByRole("link", { name: dashboardLink }).click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.getByRole("combobox", { name: theme, exact: true }).selectOption("midnight");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "midnight");
    await page.reload();
    await expect(page.getByRole("combobox", { name: theme, exact: true })).toHaveValue("midnight");
    await page.getByRole("link", { name: language, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${alternate}/organizer/settings$`));
    await expect(page.getByRole("heading", { name: nextTitle, exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "midnight");
    expect((await context.cookies()).find(({ name }) => name === "bracketly_locale")?.value).toBe(alternate ? "en" : "it");

    await page.getByRole("link", { name: deletion, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${alternate}/organizer/settings/delete-account$`));
    await expect(page.getByRole("heading", { name: deletion, exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox")).toBeVisible();
    await expect(page.getByRole("checkbox")).toBeDisabled();
    await page.goto(`${alternate}/organizer/account?status=review`);
    await expect(page).toHaveURL(new RegExp(`${alternate}/organizer/settings/delete-account\\?status=review$`));
    await expect(page.getByRole("checkbox")).toBeVisible();
    await expect(page.getByRole("checkbox")).toBeDisabled();
  });
}
