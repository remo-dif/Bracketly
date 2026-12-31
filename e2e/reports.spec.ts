import { expect, test, type BrowserContext } from "@playwright/test";

async function signInFixture(context: BrowserContext, baseURL: string, marker = "Zml4dHVyZQ") {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "00000000-0000-4000-8000-000000000401", exp: expires, role: "authenticated",
  })}.${marker}`;
  // The fixture API serves a synthetic user. PostgreSQL authorization is tested separately.
  await context.addCookies([{
    url: baseURL,
    name: "sb-127-auth-token",
    value: `base64-${encode({ access_token: accessToken, refresh_token: "fixture", expires_at: expires, token_type: "bearer" })}`,
  }]);
}

test("the organizer sees aggregate counts and can submit and correct a report", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/organizer");
  await expect(page.getByRole("link", { name: "Nuovo evento" })).toBeInViewport();
  await expect(page.getByText("2 eventi in questa pagina")).toBeVisible();
  await expect(page.getByText("1 report da compilare")).toBeVisible();
  const summary = page.getByRole("region", { name: "Risultati degli eventi in questa pagina" });
  await expect(summary).toContainText("Nessun report");
  const completed = page.getByRole("article").filter({ hasText: "Evento concluso" });
  await expect(completed).toContainText("Visualizzazioni14");
  await expect(completed).toContainText("Click di iscrizione6");
  await expect(completed).toContainText("Da dichiarare");
  const locked = page.getByRole("article").filter({ hasText: "Evento di oggi" });
  await expect(locked).toContainText("4 febbraio 2035 (Europe/Rome)");
  await expect(locked.getByRole("link", { name: /report/i })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await completed.getByRole("link", { name: "Compila report: Evento concluso" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Compila report" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Da dichiarare");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByLabel("Iscritti dichiarati").fill("0");
  await page.getByLabel("Nota (facoltativa)").fill("Verifica sintetica");
  await page.getByRole("button", { name: "Invia report" }).click();
  await expect(page.getByRole("status")).toHaveText("Report salvato.");
  await expect(completed).toContainText("Iscritti dichiarati0");
  await expect(summary).toContainText("Iscritti attribuiti a Bracketly0");
  await expect(summary).toContainText("Report ricevuti: 1 su 2");

  await completed.getByRole("link", { name: "Modifica report: Evento concluso" }).click();
  await expect(page.getByRole("heading", { name: "Modifica report" })).toBeVisible();
  await expect(page.getByRole("status").getByText("0", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Ultimo numero confermato");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const reportSummary = page.getByRole("complementary", { name: "Riepilogo report" });
  const saveChanges = page.getByRole("button", { name: "Salva modifiche" });
  const mobileSummary = (await reportSummary.boundingBox())!;
  const mobileSave = (await saveChanges.boundingBox())!;
  expect(mobileSummary.y).toBeGreaterThan(mobileSave.y + mobileSave.height);
  await page.setViewportSize({ width: 1440, height: 900 });
  const desktopSummary = (await reportSummary.boundingBox())!;
  expect(desktopSummary.width).toBe(300);
  expect(desktopSummary.x).toBeGreaterThan((await saveChanges.boundingBox())!.x);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByLabel("Nota (facoltativa)")).toHaveValue("Verifica sintetica");
  await page.getByLabel("Iscritti dichiarati").fill("3");
  await page.getByRole("button", { name: "Salva modifiche" }).click();
  await expect(completed).toContainText("Iscritti dichiarati3");
  await expect(page.getByText("1 report da compilare")).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const heading = await completed.getByRole("heading").boundingBox();
  const metrics = await completed.getByText("Visualizzazioni").boundingBox();
  expect(metrics!.x).toBeGreaterThan(heading!.x + heading!.width);
});

test("a report previews the submitted count and rolls back after a failed save", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!, Buffer.from("report-write-down").toString("base64url"));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/organizer/events/00000000-0000-4000-8000-000000000421/report");
  const status = page.getByRole("status");
  await expect(page.getByRole("heading", { name: "Edit report" })).toBeVisible();
  await expect(status.getByText("0", { exact: true })).toBeVisible();
  await expect(status).toContainText("Last confirmed count");
  const count = page.getByLabel("Reported registrations");
  const note = page.getByLabel("Note (optional)");
  const save = page.locator("form").getByRole("button");

  const responseGate = Promise.withResolvers<void>();
  await page.route(page.url(), async (route) => {
    if (route.request().method() === "POST") await responseGate.promise;
    await route.continue();
  });
  await count.fill("42");
  await note.fill("Keep this draft");
  try {
    await save.click();
    await expect(status.getByText("42", { exact: true })).toBeVisible();
    await expect(status).toContainText("Saving…");
    await expect(save).toBeDisabled();
  } finally {
    responseGate.resolve();
  }

  await expect(page.locator("form").getByRole("alert")).toHaveText("The report could not be saved. Try again.");
  await expect(status.getByText("0", { exact: true })).toBeVisible();
  await expect(status).toContainText("Last confirmed count");
  await expect(count).toHaveValue("42");
  await expect(note).toHaveValue("Keep this draft");
  await expect(save).toBeEnabled();
});

test("a temporary organizer dashboard failure offers a retry", async ({ context, page, baseURL, request }) => {
  const marker = Buffer.from("dashboard-retry").toString("base64url");
  const control = `http://127.0.0.1:3101/control/dashboard-status?marker=${marker}`;
  await signInFixture(context, baseURL!, marker);
  await expect(await request.get(`${control}&status=503`)).toBeOK();
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/organizer");
    await expect(page.getByText("Non è stato possibile caricare gli eventi. Ricarica la pagina.", { exact: true }))
      .toBeVisible();
    await expect(page.getByRole("link", { name: "Riprova" })).toHaveAttribute("href", "/organizer");
  } finally {
    await expect(await request.get(`${control}&status=200`)).toBeOK();
  }
  await page.getByRole("link", { name: "Riprova" }).click();
  await expect(page).toHaveURL(`${baseURL}/organizer`);
  await expect(page.getByRole("heading", { name: "Evento concluso", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Risultati degli eventi in questa pagina" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Riprova" })).toHaveCount(0);
});

test("localizes the organizer dashboard at 360 px", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/organizer?status=report-saved");
  await expect(page.getByRole("heading", { name: "Organizer area" })).toBeVisible();
  await expect(page.getByRole("link", { name: "New event" })).toHaveAttribute("href", "/en/organizer/events/new");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Report saved.");
  await expect(page.getByRole("complementary", { name: "How to read the data" })).toBeVisible();
  const summary = page.getByRole("region", { name: "Results for events on this page" });
  await expect(summary).toContainText("Registrations attributed to Bracketly");
  await expect(summary).toContainText("Registration clicks");
  const locked = page.getByRole("article").filter({ hasText: "Evento di oggi" });
  await expect(locked).toContainText("Report available from February 4, 2035 (Europe/Rome).");
  const completed = page.getByRole("article").filter({ hasText: "Evento concluso" });
  await expect(completed.getByRole("link", { name: /^(Submit|Edit) report:/ })).toHaveAttribute(
    "href", "/en/organizer/events/00000000-0000-4000-8000-000000000421/report",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator("summary").filter({ hasText: "EN" }).click();
  await page.getByRole("link", { name: "Italiano" }).click();
  await expect(page).toHaveURL(`${baseURL}/organizer?status=report-saved`);
  await expect(page.getByRole("heading", { name: "Area organizzatore" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Come leggere i dati" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Report salvato.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("the Italian event editor shows prefilled fields and a save action at 360 px", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/organizer/events/00000000-0000-4000-8000-000000000001");
  await expect(page.getByRole("heading", { name: "Modifica evento" })).toBeVisible();
  await expect(page.getByLabel("Titolo", { exact: true })).toHaveValue("Torneo di prova a Roma");
  await expect(page.getByRole("button", { name: "Salva modifiche" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("localizes the event editor and report form in English at 360 px", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!, Buffer.from("english-report").toString("base64url"));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/organizer/events/00000000-0000-4000-8000-000000000001");
  await expect(page.getByRole("heading", { name: "Edit event" })).toBeVisible();
  await expect(page.getByLabel("Tournament name")).toHaveValue("Torneo di prova a Roma");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
  await page.getByLabel("Registration link").fill("http://example.com");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Enter a valid HTTPS link without credentials.")).toBeVisible();

  await page.goto("/en/organizer/events/00000000-0000-4000-8000-000000000421/report");
  await expect(page.getByRole("heading", { name: "Submit report" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Awaiting report");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByLabel("Reported registrations").fill("0");
  await page.getByLabel("Note (optional)").fill("English report");
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page).toHaveURL(`${baseURL}/en/organizer?status=report-saved`);
  await expect(page.getByRole("status")).toHaveText("Report saved.");
  await page.getByRole("link", { name: "Edit report: Evento concluso" }).click();
  await expect(page.getByRole("heading", { name: "Edit report" })).toBeVisible();
  await expect(page.getByRole("status").getByText("0", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Last confirmed count");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
