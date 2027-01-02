import { expect, test } from "@playwright/test";

const languages = [
  { locale: "it", path: "/welcome", catalog: "/", organizer: "/organizer", alternate: "/en/welcome",
    heading: "Il prossimo round è qui.", browse: "Trova un torneo", organize: "Area organizzatori",
    language: "IT Lingua", other: "English", about: "Scopri Bracketly" },
  { locale: "en", path: "/en/welcome", catalog: "/en", organizer: "/en/organizer", alternate: "/welcome",
    heading: "Your next round starts here.", browse: "Find a tournament", organize: "Organizer area",
    language: "EN Language", other: "Italiano", about: "About Bracketly" },
] as const;

for (const copy of languages) {
  for (const width of [360, 1440]) {
    test(`landing navigation and layout in ${copy.locale} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      await page.emulateMedia({ colorScheme: width === 360 ? "dark" : "light", reducedMotion: "reduce" });
      await page.goto(copy.path);
      await expect(page.locator("html")).toHaveAttribute("lang", copy.locale);
      await expect(page.locator("html")).toHaveAttribute("data-theme", width === 360 ? "dark" : "light");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { name: copy.heading })).toBeVisible();
      await expect(main.getByRole("link", { name: copy.browse })).toHaveAttribute("href", copy.catalog);
      await expect(main.getByRole("link", { name: copy.organize })).toHaveAttribute("href", copy.organizer);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const hero = main.getByRole("region", { name: copy.heading });
      const heading = await hero.getByRole("heading").boundingBox();
      const primary = await hero.getByRole("link", { name: copy.browse }).boundingBox();
      const secondary = await hero.getByRole("link", { name: copy.organize }).boundingBox();
      const poster = await hero.locator("svg[viewBox='0 0 520 295']").boundingBox();
      expect(heading && primary && secondary && poster).toBeTruthy();
      if (width === 360) {
        expect(secondary!.y).toBeGreaterThanOrEqual(primary!.y + primary!.height);
        expect(poster!.y).toBeGreaterThanOrEqual(secondary!.y + secondary!.height);
      } else {
        expect(secondary!.y).toBe(primary!.y);
        expect(poster!.x).toBeGreaterThanOrEqual(heading!.x + heading!.width);
      }
      await test.info().attach("landing", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: copy.locale === "it" ? "Vai al contenuto" : "Skip to content" })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(main).toBeFocused();
      const language = page.getByLabel(copy.language, { exact: true });
      await language.focus();
      await expect(language).toBeFocused();
      await language.press("Enter");
      await page.getByRole("link", { name: copy.other }).click();
      await expect(page).toHaveURL(new RegExp(`${copy.alternate}$`));
      const alternate = copy.locale === "it" ? languages[1] : languages[0];
      await page.getByRole("main").getByRole("link", { name: alternate.browse }).click();
      await expect(page.getByRole("link", { name: alternate.about })).toBeVisible();
      await page.getByRole("link", { name: alternate.about }).click();
      await expect(page).toHaveURL(new RegExp(`${alternate.path}$`));
    });
  }
}

test("the public landing works before client hydration", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("/en/welcome");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: languages[1].heading })).toBeVisible();
    await main.getByRole("link", { name: languages[1].organize }).click();
    await expect(page).toHaveURL(/\/en\/login$/);
  } finally {
    await context.close();
  }
});

test("the landing follows its available width inside a wide viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/welcome");
  const main = page.getByRole("main");
  const players = page.getByRole("region", { name: "Find your next match." });
  const organizers = page.getByRole("region", { name: "Get your tournament seen." });

  const organizersShareRow = async () => {
    const [left, right] = await Promise.all([players.boundingBox(), organizers.boundingBox()]);
    return Boolean(left && right && right.x >= left.x + left.width && right.y === left.y);
  };
  await expect.poll(organizersShareRow).toBe(true);

  await main.evaluate((element) => { element.style.maxInlineSize = "38rem"; });
  await expect.poll(organizersShareRow).toBe(false);
  expect(await main.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
    await main.evaluate((element) => element.clientWidth),
  );
});

test("mobile landing renders without event tracking or large layout shifts", async ({ browser, baseURL }) => {
  const samples = [];
  for (let index = 0; index < 5; index++) {
    const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
    try {
      const page = await context.newPage();
      const trackingRequests: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/api/event-views") trackingRequests.push(request.url());
      });
      await page.addInitScript(() => {
        let shift = 0;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const layout = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!layout.hadRecentInput) shift += layout.value;
          }
          document.documentElement.dataset.landingShift = String(shift);
        });
        observer.observe({ type: "layout-shift", buffered: true });
      });
      await page.goto("/en/welcome");
      await expect(page.getByRole("link", { name: languages[1].browse })).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      });
      const sample = await page.evaluate(() => ({
        shift: Number(document.documentElement.dataset.landingShift ?? 0),
        domContentLoadedMs: Math.round(
          (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).domContentLoadedEventEnd,
        ),
      }));
      expect(sample.shift).toBeLessThanOrEqual(0.1);
      expect(trackingRequests).toEqual([]);
      samples.push(sample);
    } finally {
      await context.close();
    }
  }
  const results = JSON.stringify({ browser: browser.version(), samples });
  console.log(results);
  await test.info().attach("landing-performance", { body: results, contentType: "application/json" });
});
