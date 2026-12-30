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
  const noticeResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/session-notice" && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Accedi con Discord" }).click();
  await expect(page).toHaveURL(`${baseURL}/organizer`);
  await expect(otherTab).toHaveURL(`${baseURL}/en/organizer`);
  await expect(otherTab.getByRole("button", { name: "Sign out" })).toBeVisible();
  const notice = await noticeResponse;
  expect(notice.status()).toBe(200);
  const replay = await context.request.post("/api/session-notice", { data: notice.request().postData()! });
  expect(replay.status()).toBe(204);

  const lateTab = await context.newPage();
  await lateTab.goto("/en/login");
  await expect(lateTab).toHaveURL(`${baseURL}/en/organizer`);

  await otherTab.setViewportSize({ width: 360, height: 800 });
  await otherTab.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Tournaments" }).click();
  await expect(otherTab).toHaveURL(`${baseURL}/en`);
  const organizerArea = otherTab.getByRole("link", { name: "Organizer area", exact: true });
  await expect(organizerArea).toHaveAttribute("href", "/en/organizer");
  await otherTab.getByRole("link", { name: "Tournament details: Torneo di prova a Roma", exact: true }).click();
  await expect(otherTab).toHaveURL(/\/en\/events\//);
  await organizerArea.click();
  await expect(otherTab).toHaveURL(`${baseURL}/en/organizer`);
  await expect(otherTab.getByRole("button", { name: "Sign out" })).toBeVisible();

  await page.getByRole("button", { name: "Esci", exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/`);
  await expect(otherTab).toHaveURL(`${baseURL}/en/login`);
  await expect(otherTab.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  await expect(lateTab).toHaveURL(`${baseURL}/en/login`);
});

test("a URL nonce without a server-issued notice cannot broadcast a login", async ({ context, page, baseURL }) => {
  const otherTab = await context.newPage();
  await otherTab.goto("/en/login");

  const rejectedNotice = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/session-notice" && response.request().method() === "POST",
  );
  await page.goto("/?session-change=00000000-0000-4000-8000-000000000001");
  expect((await rejectedNotice).status()).toBe(204);
  await expect(page).toHaveURL(`${baseURL}/`);
  await expect(otherTab).toHaveURL(`${baseURL}/en/login`);
});
