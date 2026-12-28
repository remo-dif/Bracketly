import { expect, test } from "@playwright/test";

test("combines all filters and restores results on Back without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  try {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.getByRole("heading", { name: "Prossimi tornei" })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(24);
    await page.getByLabel("Gioco").selectOption("fixture-fighter");
    const country = page.getByRole("combobox", { name: "Paese", exact: true });
    await country.selectOption("IT");
    await page.getByLabel("Formato").selectOption("in_person");
    await page.getByLabel("Data dell’evento").fill("2035-02-03");
    await page.getByRole("button", { name: "Applica filtri" }).click();
    await expect(page).toHaveURL(/game=fixture-fighter&country=IT&format=in_person&date=2035-02-03/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Torneo di prova a Roma" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Filtri attivi" }).getByRole("link")).toHaveCount(4);
    await country.selectOption("FR");
    await page.getByRole("button", { name: "Applica filtri" }).click();
    await expect(page.getByRole("status")).toHaveText("Nessun torneo corrisponde ai filtri.");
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
  await expect(page.getByRole("link", { name: "Iscriviti: Torneo di prova a Roma" }))
    .toHaveAttribute("href", /^\/go\/.+\?src=catalog&t=/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("catalog dropdowns show an outline for keyboard focus but not for a pointer click", async ({ page }) => {
  await page.goto("/");
  const game = page.getByRole("combobox", { name: "Gioco", exact: true });
  await expect(page.getByRole("link", { name: "Azzera filtri" }).locator("svg")).toBeVisible();
  await game.click();
  await expect(game).toBeFocused();
  await expect(game).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Escape");

  await page.reload();
  await page.getByRole("link", { name: "Accedi", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(game).toBeFocused();
  await expect(game).toHaveCSS("outline-style", "solid");
  await expect(game).toHaveCSS("outline-width", "2px");
});
