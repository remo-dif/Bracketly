import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const scenarios = [
  { prefix: "", title: "Impostazioni account", theme: "Tema", signOut: "Esci", preferences: "Preferenze",
    language: "English", alternate: "/en", nextTitle: "Account settings", deletion: "Delete account" },
  { prefix: "/en", title: "Account settings", theme: "Theme", signOut: "Sign out", preferences: "Preferences",
    language: "Italiano", alternate: "", nextTitle: "Impostazioni account", deletion: "Cancella account" },
];

for (const { prefix, width, title, theme, signOut, preferences, language, alternate, nextTitle, deletion } of
  scenarios.flatMap((scenario) => [360, 1440].map((width) => ({ ...scenario, width })))) {
  test(`${title} preserves preferences and links to account deletion at ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${prefix}/organizer/settings`);
    await expect(page).toHaveURL(new RegExp(`${prefix}/login$`));
    await signInFixture(context, baseURL!);
    await page.goto(`${prefix}/organizer`);
    const hero = page.getByRole("main").locator("header").filter({ has: page.getByRole("heading", { level: 1 }) });
    const settings = hero.getByRole("link", { name: title, exact: true });
    await expect(hero.getByRole("button", { name: signOut })).toBeVisible();
    await expect(settings).toHaveAttribute("href", `${prefix}/organizer/settings`);
    await expect(page.getByRole("link", { name: title, exact: true })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await settings.click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    const panel = page.getByRole("region", { name: preferences });
    const languageBox = await panel.getByRole("group").boundingBox();
    const themeBox = await panel.getByRole("combobox", { name: theme, exact: true }).boundingBox();
    expect(languageBox).not.toBeNull();
    expect(themeBox).not.toBeNull();
    if (width === 360) {
      expect(themeBox!.y).toBeGreaterThanOrEqual(languageBox!.y + languageBox!.height);
    } else {
      expect(themeBox!.x).toBeGreaterThanOrEqual(languageBox!.x + languageBox!.width);
    }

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
