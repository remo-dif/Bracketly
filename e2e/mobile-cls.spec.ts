import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const measurements = [
  { path: "/organizer", title: "Area organizzatori", action: "Nuovo evento", organizer: true },
  { path: "/en/organizer", title: "Organizer dashboard", action: "New event", organizer: true },
  { path: "/login", title: "Accedi", action: "Accedi con Discord", organizer: false },
  { path: "/en/login", title: "Sign in", action: "Sign in with Discord", organizer: false },
  { path: "/events/00000000-0000-4000-8000-000000000001", title: "Torneo di prova a Roma", action: "Iscriviti", organizer: false },
  { path: "/en/events/00000000-0000-4000-8000-000000000001", title: "Torneo di prova a Roma", action: "Register", organizer: false },
];

type Shift = PerformanceEntry & { value: number; hadRecentInput: boolean };

for (const width of [320, 360, 390]) {
  for (const { path, title, action, organizer } of measurements) {
    test(`mobile layout stays stable on ${path} at ${width} px`, async ({ browser, baseURL }, testInfo) => {
      const samples = [];
      const repeats = process.env.MOBILE_CLS_BENCHMARK === "1" ? 7 : 1;
      for (let run = 0; run < repeats; run++) {
        const context = await browser.newContext({ baseURL, viewport: { width, height: 800 } });
        const fontGate = Promise.withResolvers<void>();
        try {
          if (organizer) await signInFixture(context, baseURL!);
          const page = await context.newPage();
          await page.route(/\.woff2?(?:\?|$)/, async (route) => {
            await fontGate.promise;
            await route.continue();
          });
          await page.goto(path, { waitUntil: "domcontentloaded" });
          const heading = page.getByRole("heading", { name: title, exact: true });
          const control = page.getByRole(path.endsWith("/login") ? "button" : "link", { name: action, exact: true });
          await expect(heading).toBeVisible();
          await expect(control).toBeVisible();
          await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
          const before = (await control.boundingBox())!;
          const fallbackWidth = await page.evaluate(() => document.documentElement.scrollWidth);
          fontGate.resolve();
          const cls = await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
            const observer = new PerformanceObserver(() => {});
            observer.observe({ type: "layout-shift", buffered: true });
            const shifts = observer.takeRecords() as Shift[];
            observer.disconnect();
            let windowStart = -Infinity;
            let previous = -Infinity;
            let current = 0;
            let highest = 0;
            for (const shift of shifts) {
              if (shift.hadRecentInput) continue;
              if (shift.startTime - previous >= 1000 || shift.startTime - windowStart >= 5000) {
                windowStart = shift.startTime;
                current = 0;
              }
              previous = shift.startTime;
              current += shift.value;
              highest = Math.max(highest, current);
            }
            return highest;
          });
          const after = (await control.boundingBox())!;
          samples.push({
            cls: Number(cls.toFixed(4)),
            actionShift: Math.max(Math.abs(after.x - before.x), Math.abs(after.y - before.y)),
            overflow: Math.max(fallbackWidth, await page.evaluate(() => document.documentElement.scrollWidth)) - width,
          });
        } finally {
          fontGate.resolve();
          await context.close();
        }
      }
      const median = samples.map(({ cls }) => cls).sort((a, b) => a - b)[Math.floor(samples.length / 2)];
      const result = { browser: browser.version(), path, width, median, samples };
      await testInfo.attach("mobile CLS samples", { body: JSON.stringify(result), contentType: "application/json" });
      if (repeats > 1) console.log(JSON.stringify(result));
      expect(median).toBeLessThan(0.10);
      for (const sample of samples) {
        expect(sample.overflow).toBeLessThanOrEqual(0);
        expect(sample.actionShift).toBeLessThanOrEqual(1);
      }
    });
  }
}
