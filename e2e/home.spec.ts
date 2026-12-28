import { expect, test } from "@playwright/test";

test("renders the Italian setup page on a narrow screen without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  try {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.getByRole("heading", { name: "Bracketly" })).toBeVisible();
    await expect(page.getByText("Il catalogo dei tornei è in preparazione.")).toBeVisible();
  } finally {
    await page.close();
  }
});
