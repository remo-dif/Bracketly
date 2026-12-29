import { performance } from "node:perf_hooks";
import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    catalogMetrics: { lcp: number; cls: number };
  }
}

test("records a local catalog performance baseline", async ({ browser, baseURL }) => {
  test.skip(process.env.CATALOG_BENCHMARK !== "1", "Run explicitly to record the laboratory baseline.");
  const samples = [];
  for (let run = 0; run < 7; run++) {
    const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
    try {
      await context.addInitScript(() => {
        const metrics = { lcp: 0, cls: 0 };
        window.catalogMetrics = metrics;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) metrics.lcp = entry.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!shift.hadRecentInput) metrics.cls += shift.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      });

      const page = await context.newPage();
      const initialStart = performance.now();
      await page.goto("/");
      await expect(page.getByRole("article")).toHaveCount(24);
      await expect(page.getByRole("heading", { name: "Torneo di prova a Roma" })).toBeVisible();
      const initialMs = performance.now() - initialStart;
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      });
      await page.getByLabel("Paese").selectOption("FR");
      const { lcp, cls } = await page.evaluate(() => window.catalogMetrics);
      const filterStart = performance.now();
      await page.getByRole("button", { name: "Applica filtri" }).click();
      await expect(page.getByRole("article")).toHaveCount(14);
      await expect(page.getByRole("heading", { name: "Torneo di prova 15", exact: true })).toBeVisible();
      samples.push({
        initialMs: Math.round(initialMs), filterMs: Math.round(performance.now() - filterStart),
        lcpMs: Math.round(lcp), layoutShift: Number(cls.toFixed(4)),
      });
    } finally {
      await context.close();
    }
  }
  console.log(JSON.stringify({ browser: browser.version(), samples }));
});

test("records a 3G and 4x CPU catalog baseline", async ({ browser, baseURL }) => {
  test.skip(process.env.CATALOG_BENCHMARK !== "1", "Run explicitly to record the laboratory baseline.");
  const samples = [];
  for (let run = 0; run < 3; run++) {
    const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: 1_600_000 / 8,
        uploadThroughput: 750_000 / 8,
        connectionType: "cellular3g",
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const start = performance.now();
      await page.goto("/");
      await expect(page.getByRole("article")).toHaveCount(24);
      await expect(page.getByRole("heading", { name: "Torneo di prova a Roma" })).toBeVisible();
      const initialMs = performance.now() - start;
      await page.getByLabel("Paese").selectOption("FR");
      const filterStart = performance.now();
      await page.getByRole("button", { name: "Applica filtri" }).click();
      await expect(page.getByRole("article")).toHaveCount(14);
      await expect(page.getByRole("heading", { name: "Torneo di prova 15", exact: true })).toBeVisible();
      samples.push({ initialMs: Math.round(initialMs), filterMs: Math.round(performance.now() - filterStart) });
    } finally {
      await context.close();
    }
  }
  console.log(JSON.stringify({ browser: browser.version(), profile: "3g-4x-cpu", samples }));
});
