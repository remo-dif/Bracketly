import { expect, test } from "@playwright/test";

test("the new-event form adapts to viewport and shows localized validation", async ({ context, page, baseURL }) => {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "00000000-0000-4000-8000-000000000401", exp: expires, role: "authenticated",
  })}.Zml4dHVyZQ`;
  await context.addCookies([{
    url: baseURL!,
    name: "sb-127-auth-token",
    value: `base64-${encode({ access_token: accessToken, refresh_token: "fixture", expires_at: expires, token_type: "bearer" })}`,
  }]);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/organizer/events/new");
  await expect(page.getByRole("heading", { name: "Nuovo evento" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pubblica evento" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await page.goto("/en/organizer/events/new");
  await expect(page.getByRole("heading", { name: "New event" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Organizer area" })).toHaveAttribute("href", "/en/organizer");
  const title = page.getByRole("textbox", { name: "Tournament name" });
  const game = page.getByRole("combobox", { name: "Game" });
  expect((await game.boundingBox())!.y).toBeGreaterThan((await title.boundingBox())!.y);
  await page.setViewportSize({ width: 1100, height: 900 });
  expect((await game.boundingBox())!.x).toBeGreaterThan((await title.boundingBox())!.x);
  await title.fill("Fixture tournament");
  await game.selectOption({ label: "Fixture Fighter" });
  await page.getByLabel("Local date and time").fill("2035-02-05T19:00");
  await page.getByRole("combobox", { name: "Format" }).selectOption("online");
  await page.getByLabel("Capacity").fill("32");
  await page.getByLabel("Registration link").fill("http://example.com");
  await page.getByLabel("Short description").fill("A fixture for localized validation.");
  await page.getByRole("button", { name: "Publish event" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Check the highlighted fields.");
  await expect(page.getByText("Enter a valid HTTPS link without credentials.")).toBeVisible();
});
