import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext } from "@playwright/test";

async function signInFixture(context: BrowserContext, baseURL: string, publishing = false) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: publishing ? "00000000-0000-4000-8000-000000000402" : "00000000-0000-4000-8000-000000000401", exp: expires, role: "authenticated",
  })}.${publishing ? "cHVibGlzaGluZw" : "Zml4dHVyZQ"}`;
  await context.addCookies([{
    url: baseURL,
    name: "sb-127-auth-token",
    value: `base64-${encode({ access_token: accessToken, refresh_token: "fixture", expires_at: expires, token_type: "bearer" })}`,
  }]);
}

test("the new-event form adapts to viewport and shows localized validation", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!);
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

test("publishes once after a duplicate submission, then edits and reloads the event", async ({
  context, page, baseURL,
}) => {
  await signInFixture(context, baseURL!, true);
  await page.setViewportSize({ width: 360, height: 800 });

  const title = `Publication fixture ${randomUUID()}`;
  const revisedTitle = `Edited ${title}`;
  const future = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 16);
  const createPath = "/en/organizer/events/new";
  await page.goto(createPath);
  await page.getByLabel("Tournament name").fill(title);
  await page.getByRole("combobox", { name: "Game" }).selectOption({ label: "Fixture Fighter" });
  await page.getByLabel("Local date and time").fill(future);
  await page.getByRole("combobox", { name: "Event time zone" }).selectOption("UTC");
  await page.getByRole("combobox", { name: "Format" }).selectOption("online");
  await page.getByLabel("Capacity").fill("32");
  await page.getByLabel("Registration link").fill("https://example.com/signup");
  await page.getByLabel("Short description").fill("Fixture event created from the organizer form.");

  // Deliver the exact submission twice, including the Server Action's bound event ID.
  const publicationResponses: { status: number; redirect: string | undefined }[] = [];
  await page.route(`${baseURL}${createPath}`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const first = await route.fetch({ maxRedirects: 0 });
    const retry = await route.fetch({ maxRedirects: 0 });
    for (const response of [first, retry]) {
      publicationResponses.push({
        status: response.status(),
        redirect: response.headers()["x-action-redirect"] ?? response.headers().location,
      });
    }
    await route.fulfill({ response: retry });
  });
  await page.getByRole("button", { name: "Publish event" }).click();
  await expect(page).toHaveURL(`${baseURL}/en/organizer?status=published`);
  await expect(page.getByRole("status")).toHaveText("Event published.");
  expect(publicationResponses).toEqual([
    { status: 200, redirect: expect.stringContaining("/en/organizer?status=published") },
    { status: 200, redirect: expect.stringContaining("/en/organizer?status=published") },
  ]);

  const createdHeading = page.getByRole("heading", { name: title, exact: true });
  await expect(createdHeading).toHaveCount(1);
  await page.reload();
  await expect(createdHeading).toHaveCount(1);
  const edit = page.getByRole("link", { name: `Edit event: ${title}`, exact: true });
  const editPath = await edit.getAttribute("href");
  expect(editPath).toMatch(/^\/en\/organizer\/events\/[a-f0-9-]+$/);
  await edit.click();
  await expect(page.getByLabel("Tournament name")).toHaveValue(title);
  await expect(page.getByLabel("Local date and time")).toHaveValue(future);
  await page.getByLabel("Tournament name").fill(revisedTitle);
  await page.getByLabel("Capacity").fill("48");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(`${baseURL}/en/organizer?status=saved`);
  await expect(page.getByRole("status")).toHaveText("Changes saved.");
  await page.reload();
  await expect(createdHeading).toHaveCount(0);
  const revised = page.getByRole("link", { name: `Edit event: ${revisedTitle}`, exact: true });
  await expect(revised).toHaveAttribute("href", editPath!);
  await revised.click();
  await expect(page.getByLabel("Tournament name")).toHaveValue(revisedTitle);
  await expect(page.getByLabel("Capacity")).toHaveValue("48");
});
