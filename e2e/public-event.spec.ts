import { expect, test } from "@playwright/test";

const id = "00000000-0000-4000-8000-000000000001";

test("guests can share an event and register through its tracked redirect", async ({ page, request, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("Fixture clipboard denial")) } });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Dettagli torneo: Torneo di prova a Roma", exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/events/${id}`);
  await expect(page).toHaveTitle("Torneo di prova a Roma · Bracketly");
  await expect(page.getByRole("heading", { name: "Torneo di prova a Roma" })).toBeVisible();
  await expect(page.getByLabel("Link all’evento")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  const metrics = async () => (await request.get("http://127.0.0.1:3101/metrics")).json();
  await expect.poll(metrics).toContainEqual({
    kind: "view", event_id: id, src: "direct", visitor_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
  });

  const link = page.getByRole("link", { name: "Iscriviti", exact: true });
  await expect(link).toBeInViewport();
  await page.getByRole("button", { name: "Copia link" }).click();
  await expect(page.getByLabel("Link all’evento")).toHaveValue(`${baseURL}/events/${id}`);
  await expect(link).toHaveAttribute("href", new RegExp(`^/go/${id}\\?src=direct&t=`));
  const href = await link.getAttribute("href");
  if (!href) throw new Error("Missing registration link.");
  const redirect = await request.get(href, { maxRedirects: 0 });
  expect(redirect.status()).toBe(303);
  expect(redirect.headers().location).toBe("https://example.com/signup");
  await expect.poll(metrics).toContainEqual({
    kind: "click", event_id: id, src: "direct", visitor_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
  });
});

test("the English tournament details expose sharing and tracked registration at 360 px", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const url = `${baseURL}/en/events/${id}`;
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Tournament details" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Register", exact: true })).toBeInViewport();
  await expect(page.getByRole("link", { name: "Register", exact: true })).toHaveAttribute(
    "href", new RegExp(`^/go/${id}\\?src=direct&t=.+&lang=en$`),
  );
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("status")).toHaveText("Link copied.");
  await expect(page.getByLabel("Event link")).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("unknown event IDs do not expose a registration action", async ({ page }) => {
  const response = await page.goto("/events/00000000-0000-4000-8000-000000999999");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Evento non disponibile" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Iscriviti" })).toHaveCount(0);
});

test("a temporary event-detail failure offers a localized retry", async ({ page, request, baseURL }) => {
  const retryId = "00000000-0000-4000-8000-000000000429";
  const control = `http://127.0.0.1:3101/control/events-status?event=${retryId}`;
  await expect(await request.get(`${control}&status=503`)).toBeOK();
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/events/${retryId}`);
    await expect(page.getByText("Non è stato possibile caricare l’evento.", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Riprova" })).toHaveAttribute("href", `/events/${retryId}`);
  } finally {
    await expect(await request.get(`${control}&status=200`)).toBeOK();
  }
  await page.getByRole("link", { name: "Riprova" }).click();
  await expect(page).toHaveURL(`${baseURL}/events/${retryId}`);
  await expect(page.getByRole("heading", { name: "Torneo di prova per il retry" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Riprova" })).toHaveCount(0);
});
