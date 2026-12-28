import { expect, test } from "@playwright/test";

test("the organizer sees aggregate counts and can submit and correct a report", async ({ context, page, baseURL }) => {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "00000000-0000-4000-8000-000000000401", exp: expires, role: "authenticated",
  })}.Zml4dHVyZQ`;
  // The fixture API serves a synthetic user. PostgreSQL authorization is tested separately.
  await context.addCookies([{
    url: baseURL!,
    name: "sb-127-auth-token",
    value: `base64-${encode({ access_token: accessToken, refresh_token: "fixture", expires_at: expires, token_type: "bearer" })}`,
  }]);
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
  await page.getByLabel("Iscritti dichiarati").fill("0");
  await page.getByLabel("Nota (facoltativa)").fill("Verifica sintetica");
  await page.getByRole("button", { name: "Salva report" }).click();
  await expect(page.getByRole("status")).toHaveText("Report salvato.");
  await expect(completed).toContainText("Iscritti dichiarati0");
  await expect(summary).toContainText("Iscritti attribuiti a Bracketly0");
  await expect(summary).toContainText("Report ricevuti: 1 su 2");

  await completed.getByRole("link", { name: "Modifica report: Evento concluso" }).click();
  await expect(page.getByLabel("Nota (facoltativa)")).toHaveValue("Verifica sintetica");
  await page.getByLabel("Iscritti dichiarati").fill("3");
  await page.getByRole("button", { name: "Salva report" }).click();
  await expect(completed).toContainText("Iscritti dichiarati3");
  await expect(page.getByText("1 report da compilare")).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const heading = await completed.getByRole("heading").boundingBox();
  const metrics = await completed.getByText("Visualizzazioni").boundingBox();
  expect(metrics!.x).toBeGreaterThan(heading!.x + heading!.width);
});
