import { expect, test } from "@playwright/test";

test("combines all filters and restores results on Back without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  try {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.getByRole("heading", { level: 1, name: "Tornei di picchiaduro in Italia" })).toBeVisible();
    const results = page.getByRole("region", { name: "Prossimi tornei" });
    await expect(results.getByText("24 tornei in questa pagina")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(24);
    await page.getByLabel("Gioco").selectOption("fixture-fighter");
    const country = page.getByRole("combobox", { name: "Paese", exact: true });
    await country.selectOption("IT");
    await page.getByLabel("Formato").selectOption("in_person");
    await page.getByLabel("Data dell’evento").fill("2035-02-03");
    await expect(results.getByText("24 tornei in questa pagina")).toBeVisible();
    await page.getByRole("button", { name: "Applica filtri" }).click();
    await expect(page).toHaveURL(/game=fixture-fighter&country=IT&format=in_person&date=2035-02-03/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(results.getByText("01 torneo", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Torneo di prova a Roma" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Filtri attivi" }).getByRole("link")).toHaveCount(4);
    await country.selectOption("FR");
    await page.getByRole("button", { name: "Applica filtri" }).click();
    await expect(page.getByRole("status")).toHaveText("Nessun torneo corrisponde ai filtri.");
    await expect(results.getByText("00 tornei", { exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(country).toHaveValue("IT");
    await page.goForward();
    await expect(page.getByRole("status")).toContainText("Nessun torneo");
    await page.getByRole("link", { name: "Azzera filtri" }).click();
    await expect(page.getByRole("article")).toHaveCount(24);
    await page.getByRole("link", { name: "Pagina successiva" }).click();
    await expect(page.getByRole("article")).toHaveCount(4);
  } finally {
    await page.close();
  }
});

test("active filters can be removed with the keyboard while keeping the other URL filters", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/?game=fixture-fighter&country=IT&format=in_person&page=2");
  const activeFilters = page.getByRole("list", { name: "Filtri attivi" });
  await expect(activeFilters.getByRole("link")).toHaveCount(3);
  const countryChip = activeFilters.getByRole("link", { name: "Rimuovi filtro Paese: Italia" });
  await countryChip.press("Enter");
  await expect(page).toHaveURL(/\/\?game=fixture-fighter&format=in_person$/);
  await expect(activeFilters.getByRole("link")).toHaveCount(2);
  await expect(page.getByRole("article")).toHaveCount(14);
  await expect(page.getByRole("link", { name: "Dettagli torneo: Torneo di prova a Roma" }))
    .toHaveAttribute("href", "/events/00000000-0000-4000-8000-000000000001");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

for (const width of [360, 1440]) {
  test(`language picker and catalog dropdown focus at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const game = page.getByRole("combobox", { name: "Gioco", exact: true });
    await expect(page.getByRole("link", { name: "Azzera filtri" }).locator("svg")).toBeVisible();
    await game.click();
    await expect(game).toBeFocused();
    await expect(game).toHaveCSS("outline-style", "none");
    await page.keyboard.press("Escape");

    await page.reload();
    const theme = page.getByRole("combobox", { name: "Tema", exact: true });
    await expect(theme).toBeEnabled();
    await page.getByRole("link", { name: "Area organizzatore", exact: true }).focus();
    await page.keyboard.press("Tab");
    const language = page.locator("summary").filter({ hasText: "IT" });
    await expect(language).toBeFocused();
    await expect(language).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    await expect(theme).toBeFocused();
    await expect(theme).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    await expect(game).toBeFocused();
    await expect(game).toHaveCSS("outline-style", "solid");
    await expect(game).toHaveCSS("outline-width", "2px");
  });
}

for (const path of ["/", "/en"]) {
  test(`mobile catalog keeps its layout with and without webfonts on ${path}`, async ({ page }) => {
    const header = page.getByRole("banner");
    const nav = header.getByRole("navigation");
    const measure = async () => ({
      headerHeight: (await header.boundingBox())!.height,
      navTop: (await nav.boundingBox())!.y,
      filtersTop: (await page.getByRole("search").boundingBox())!.y,
      firstCardTop: (await page.getByRole("article").first().boundingBox())!.y,
      overflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    });
    const fontPattern = "**/*.woff2";
    const blockFont = (route: import("@playwright/test").Route) => route.abort();
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.route(fontPattern, blockFont);
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const fallback = await measure();
      await page.unroute(fontPattern, blockFont);
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      expect(fallback.overflow).toBe(false);
      expect(await measure()).toEqual(fallback);
    }
  });
}
