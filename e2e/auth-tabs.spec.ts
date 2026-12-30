import { expect, test } from "@playwright/test";

test("syncs Discord login and logout across Italian and English tabs", async ({ context, page, baseURL }) => {
  const otherTab = await context.newPage();
  await otherTab.goto("/en/organizer");
  await expect(otherTab).toHaveURL(`${baseURL}/en/login`);
  await page.goto("/login");

  await page.route("http://127.0.0.1:3101/auth/v1/authorize?**", async (route) => {
    const callback = new URL("/auth/callback?code=tab-sync-fixture", baseURL);
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });
  await page.getByRole("button", { name: "Accedi con Discord" }).click();
  await expect(page).toHaveURL(`${baseURL}/organizer`);
  await expect(otherTab).toHaveURL(`${baseURL}/en/organizer`);
  await expect(otherTab.getByRole("button", { name: "Sign out" })).toBeVisible();

  await page.getByRole("button", { name: "Esci", exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/`);
  await expect(otherTab).toHaveURL(`${baseURL}/en/login`);
  await expect(otherTab.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
});
