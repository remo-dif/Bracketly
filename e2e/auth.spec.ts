import { expect, test, type BrowserContext } from "@playwright/test";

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

async function setFixtureSession(
  context: BrowserContext, baseURL: string, state: "expired" | "auth-down" | "organizer-down" | "healthy",
) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expired = state === "expired";
  const expires = Math.floor(Date.now() / 1000) + (expired ? -60 : 3600);
  const marker = Buffer.from(state).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "00000000-0000-4000-8000-000000000401", exp: expires, role: "authenticated",
  })}.${marker}`;
  await context.addCookies([{
    url: baseURL,
    name: "sb-127-auth-token",
    value: `base64-${encode({
      access_token: token, refresh_token: expired ? "expired-fixture" : "fixture",
      expires_at: expires, token_type: "bearer",
    })}`,
  }]);
}

for (const language of [
  { prefix: "", failed: "Accesso interrotto. Riprova con Discord.", expired: "La sessione è scaduta.", unavailable: "L’area organizzatore è temporaneamente indisponibile.",
    signIn: "Accedi con Discord", retry: "Riprova", organizer: "Area organizzatori" },
  { prefix: "/en", failed: "Sign-in was interrupted. Try again with Discord.", expired: "Your session has expired.", unavailable: "The organizer area is temporarily unavailable.",
    signIn: "Sign in with Discord", retry: "Try again", organizer: "Organizer dashboard" },
]) {
  const { prefix } = language;
  const locale = prefix ? "EN" : "IT";

  test(`a failed Discord sign-in URL recovers a valid session in ${locale}`, async ({ page, context, baseURL }) => {
    const failedLogin = `${baseURL}${prefix}/login?status=failed`;
    await page.goto(failedLogin);
    await expect(page).toHaveURL(failedLogin);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(language.failed);
    await expect(page.getByRole("button", { name: language.signIn })).toBeVisible();

    await setFixtureSession(context, baseURL!, "healthy");
    await page.reload();
    await expect(page).toHaveURL(`${baseURL}${prefix}/organizer`);
    await expect(page.getByRole("heading", { name: language.organizer })).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert").filter({ hasText: language.failed })).toHaveCount(0);
  });

  test(`an expired organizer session asks for Discord sign-in in ${locale}`, async ({ page, context, baseURL }) => {
    await setFixtureSession(context, baseURL!, "expired");
    await page.goto(`${prefix}/organizer`);
    await expect(page).toHaveURL(`${baseURL}${prefix}/login?status=session-expired`);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(language.expired);
    await expect(page.getByRole("button", { name: language.signIn })).toBeVisible();
  });

  test(`a temporary organizer lookup failure can be retried in ${locale}`, async ({ page, context, baseURL }) => {
    await setFixtureSession(context, baseURL!, "organizer-down");
    const [session] = await context.cookies(baseURL!);
    await page.goto(`${prefix}/organizer/events/new`);
    await expect(page).toHaveURL(`${baseURL}${prefix}/login?status=organizer-unavailable`);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(language.unavailable);
    await expect(page.getByRole("button", { name: language.signIn })).toHaveCount(0);
    expect(await context.cookies(baseURL!)).toContainEqual(session);
    await setFixtureSession(context, baseURL!, "healthy");
    await page.getByRole("link", { name: language.retry }).click();
    await expect(page).toHaveURL(`${baseURL}${prefix}/organizer`);
    await expect(page.getByRole("heading", { name: language.organizer })).toBeVisible();
  });
}

test("a temporary Auth failure does not ask the organizer to sign in again", async ({ page, context, baseURL }) => {
  await setFixtureSession(context, baseURL!, "auth-down");
  await page.goto("/en/organizer");
  await expect(page).toHaveURL(`${baseURL}/en/login?status=organizer-unavailable`);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("The organizer area is temporarily unavailable.");
  await expect(page.getByRole("button", { name: "Sign in with Discord" })).toHaveCount(0);
});
