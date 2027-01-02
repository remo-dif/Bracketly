import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

test("the organizer sees aggregate counts and can submit and correct a report", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/organizer");
  await expect(page.getByRole("link", { name: "Nuovo evento" })).toBeInViewport();
  await expect(page.getByText("2 eventi in questa pagina")).toBeVisible();
  await expect(page.getByText("1 report da compilare")).toBeVisible();
  const summary = page.getByRole("region", { name: "Risultati promozione" });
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
  expect(metrics!.y).toBeGreaterThan(heading!.y + heading!.height);
  const editAction = await completed.getByRole("link", { name: "Modifica evento: Evento concluso" }).boundingBox();
  expect(editAction!.y).toBeGreaterThan(metrics!.y + metrics!.height);
});

test("a failed optimistic report preserves the draft for a retry that survives reload", async ({
  context, page, baseURL, request,
}) => {
  const reportPath = "/en/organizer/events/00000000-0000-4000-8000-000000000421/report";
  const control = "http://127.0.0.1:3101/control/report-retry";
  const draftNote = "Keep this draft";
  await signInFixture(context, baseURL!, Buffer.from("report-retry").toString("base64url"));
  await page.setViewportSize({ width: 360, height: 800 });

  const status = page.getByRole("status");
  const count = page.getByLabel("Reported registrations");
  const note = page.getByLabel("Note (optional)");
  const form = page.locator("form").filter({ has: count });
  const save = form.locator('button[type="submit"]');
  const responseGate = Promise.withResolvers<void>();
  const reportUrl = new URL(reportPath, baseURL).href;

  await expect(await request.get(`${control}?status=503`)).toBeOK();
  try {
    await page.goto(reportPath);
    await expect(page.getByRole("heading", { name: "Edit report" })).toBeVisible();
    await expect(status.getByText("0", { exact: true })).toBeVisible();
    await expect(status).toContainText("Last confirmed count");
    await page.route(reportUrl, async (route) => {
      if (route.request().method() === "POST") await responseGate.promise;
      await route.continue();
    });

    await count.fill("42");
    await note.fill(draftNote);
    try {
      await save.click();
      await expect(status.getByText("42", { exact: true })).toBeVisible();
      await expect(status).toContainText("Saving…");
      await expect(save).toBeDisabled();
    } finally {
      responseGate.resolve();
    }

    await expect(form.getByRole("alert")).toHaveText("The report could not be saved. Try again.");
    await expect(status.getByText("0", { exact: true })).toBeVisible();
    await expect(status).toContainText("Last confirmed count");
    await expect(count).toHaveValue("42");
    await expect(note).toHaveValue(draftNote);
    await expect(save).toBeEnabled();
  } finally {
    await expect(await request.get(`${control}?status=200`)).toBeOK();
  }

  await page.unroute(reportUrl);
  await save.click();
  await expect(page.getByRole("status")).toHaveText("Report saved.");
  const event = page.getByRole("article").filter({ hasText: "Evento concluso" });
  await expect(event.getByText("42", { exact: true })).toBeVisible();

  await page.reload();
  await expect(event.getByText("42", { exact: true })).toBeVisible();
  await event.getByRole("link", { name: "Edit report: Evento concluso" }).click();
  await expect(page).toHaveURL(reportUrl);
  await expect(status).toContainText("Last confirmed count");
  await expect(status.getByText("42", { exact: true })).toBeVisible();
  await expect(count).toHaveValue("42");
  await expect(note).toHaveValue(draftNote);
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
  await expect(page.getByRole("region", { name: "Risultati promozione" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Riprova" })).toHaveCount(0);
});

test("localizes the organizer dashboard at 360 px", async ({ context, page, baseURL }) => {
  await signInFixture(context, baseURL!, Buffer.from("dashboard-layout-mobile").toString("base64url"));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/organizer?status=report-saved");
  await expect(page.getByRole("heading", { name: "Organizer dashboard" })).toBeVisible();
  await expect(page.getByRole("link", { name: "New event" })).toHaveAttribute("href", "/en/organizer/events/new");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Report saved.");
  const englishQueue = page.getByRole("complementary", { name: "1 report to submit" });
  await expect(englishQueue.getByRole("link", { name: "Evento concluso Submit report" })).toHaveAttribute(
    "href", "/en/organizer/events/00000000-0000-4000-8000-000000000421/report",
  );
  const summary = page.getByRole("region", { name: "Promotion results" });
  await expect(summary.locator("dt").first()).toHaveText("Registrations attributed to Bracketly");
  const newEvent = (await page.getByRole("link", { name: "New event" }).boundingBox())!;
  expect(newEvent.width).toBeGreaterThan(280);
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
  await expect(page.getByRole("heading", { name: "Area organizzatori" })).toBeVisible();
  const italianSummary = page.getByRole("region", { name: "Risultati promozione" });
  await expect(italianSummary.locator("dt").first()).toHaveText("Iscritti attribuiti a Bracketly");
  const metricCards = italianSummary.locator("dl > div");
  const firstMetric = (await metricCards.nth(0).boundingBox())!;
  const secondMetric = (await metricCards.nth(1).boundingBox())!;
  const thirdMetric = (await metricCards.nth(2).boundingBox())!;
  expect(thirdMetric.y).toBe(secondMetric.y);
  expect(firstMetric.width).toBeGreaterThan(secondMetric.width);
  expect(secondMetric.y).toBeGreaterThanOrEqual(firstMetric.y + firstMetric.height);
  const italianQueue = page.getByRole("complementary", { name: "1 report da compilare" });
  await expect(italianQueue.getByRole("link", { name: "Evento concluso Compila report" })).toHaveAttribute(
    "href", "/organizer/events/00000000-0000-4000-8000-000000000421/report",
  );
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

test("repeated report submissions save one report and emit the creation event once", async ({
  context, page, baseURL, request,
}) => {
  await signInFixture(context, baseURL!, Buffer.from("report-duplicate").toString("base64url"));
  const stateUrl = "http://127.0.0.1:3101/control/report-duplicates";
  await expect(await request.post(stateUrl)).toBeOK();
  const readState = async () => (await request.get(stateUrl)).json();
  await page.goto("/en/organizer");
  await page.getByRole("link", { name: "Submit report: Evento concluso" }).click();
  const reportUrl = page.url();
  const staleTab = await context.newPage();
  await staleTab.goto(reportUrl);
  await expect(staleTab.getByRole("heading", { name: "Submit report" })).toBeVisible();

  const count = 42;
  const note = "Double-submit fixture";
  for (const tab of [page, staleTab]) {
    await tab.getByLabel("Reported registrations").fill(String(count));
    await tab.getByLabel("Note (optional)").fill(note);
  }

  const writeGate = Promise.withResolvers<void>();
  let submissions = 0;
  await page.route(reportUrl, async (route) => {
    if (route.request().method() === "POST") {
      submissions++;
      await writeGate.promise;
    }
    await route.continue();
  });
  const save = page.getByRole("button", { name: "Submit report" });
  try {
    await save.click({ clickCount: 2 });
    await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
    await expect(page.getByLabel("Reported registrations")).toBeDisabled();
    await page.keyboard.press("Enter");
    await expect.poll(() => submissions).toBe(1);
  } finally {
    writeGate.resolve();
  }
  await expect(page.getByRole("status")).toHaveText("Report saved.");
  const eventId = /\/events\/([^/]+)\/report$/.exec(reportUrl)?.[1];
  expect(eventId).toBeTruthy();
  const capture = {
    event: "registration_report_submitted",
    properties: expect.objectContaining({ event_id: eventId, declared_count: count }),
  };
  await expect.poll(readState).toEqual({ rows: [{ count, note }], writes: 1, captures: [capture] });
  expect(submissions).toBe(1);

  // The second tab still has the original form and sends a real repeat submission.
  await staleTab.getByRole("button", { name: "Submit report" }).click();
  await expect(staleTab.getByRole("status")).toHaveText("Report saved.");
  await staleTab.reload();
  const event = staleTab.getByRole("article").filter({ hasText: "Evento concluso" });
  await expect(event.getByText(String(count), { exact: true })).toBeVisible();
  await event.getByRole("link", { name: "Edit report: Evento concluso" }).click();
  await expect(staleTab.getByLabel("Reported registrations")).toHaveValue(String(count));
  await expect(staleTab.getByLabel("Note (optional)")).toHaveValue(note);
  expect(await readState()).toEqual({ rows: [{ count, note }], writes: 2, captures: [capture] });
});

const dashboardLayouts = [
  { prefix: "", title: "Area organizzatori", summaryName: "Risultati promozione", queueName: "1 report da compilare",
    declared: "Iscritti dichiarati", report: "Compila report" },
  { prefix: "/en", title: "Organizer dashboard", summaryName: "Promotion results", queueName: "1 report to submit",
    declared: "Reported registrations", report: "Submit report" },
];

for (const { prefix, title, summaryName, queueName, declared, report, width } of
  dashboardLayouts.flatMap((layout) => [360, 1440].map((width) => ({ ...layout, width })))) {
  test(`organizer summary and report links align at ${width} px on ${prefix}/organizer`, async ({ page, context, baseURL }) => {
    await signInFixture(context, baseURL!, Buffer.from(`dashboard-layout-${prefix}`).toString("base64url"));
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${prefix}/organizer`);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();

    const metricCards = page.getByRole("region", { name: summaryName }).locator("dl > div");
    const featured = (await metricCards.nth(0).boundingBox())!;
    const supporting = (await metricCards.nth(1).boundingBox())!;
    await expect(metricCards).toHaveCount(3);
    const clicks = (await metricCards.nth(2).boundingBox())!;
    expect(featured.width).toBeGreaterThan(supporting.width);
    expect(supporting.y).toBe(clicks.y);
    expect(clicks.x).toBeGreaterThan(supporting.x);
    if (width === 360) {
      expect(featured.y + featured.height).toBeLessThanOrEqual(supporting.y);
    } else {
      expect(featured.y).toBe(supporting.y);
      expect(featured.x).toBeLessThan(supporting.x);
    }

    const queue = page.getByRole("complementary", { name: queueName });
    const card = page.getByRole("article").filter({ hasText: "Evento concluso" });
    await expect(card.locator("dt").first()).toHaveText(declared);
    await expect(queue.getByRole("link", { name: `Evento concluso ${report}` })).toHaveAttribute(
      "href", `${prefix}/organizer/events/00000000-0000-4000-8000-000000000421/report`,
    );
    if (width === 1440) {
      expect((await queue.boundingBox())!.x).toBeGreaterThan((await card.boundingBox())!.x);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
