import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, resolve } from "node:path";
import { expect, test as base } from "@playwright/test";

const game = { id: "00000000-0000-4000-8000-000000000101", slug: "cache-fighter", name: "Cache Fighter" };
const event = {
  id: "00000000-0000-4000-8000-000000000501",
  title: "Catalog cache tournament",
  game_id: game.id,
  games: { slug: game.slug, name: game.name },
  starts_at: "2035-02-02T18:00:00Z",
  time_zone: "Europe/Rome",
  country_code: "IT",
  format: "online",
  capacity: 32,
  description: "Synthetic catalog cache tournament.",
};

const locales = [
  { path: "/", gameLabel: "Gioco", error: "La lista dei giochi non è disponibile al momento.", retry: "Riprova" },
  { path: "/en", gameLabel: "Game", error: "The list of games is currently unavailable.", retry: "Try again" },
] as const;

const test = base.extend<{
  catalog: {
    origin: string;
    state: { gamesStatus: number; title: string; gamesRequests: number; eventsRequests: number };
  };
}>({
  catalog: async ({}, provide, testInfo) => {
    const appDir = testInfo.outputPath("app");
    // Each scenario gets the same production build with an empty Next Data Cache.
    await cp(resolve(".next"), resolve(appDir, ".next"), {
      recursive: true,
      filter: (source) => !["cache", "dev"].includes(basename(source)),
    });

    const state = { gamesStatus: 200, title: event.title, gamesRequests: 0, eventsRequests: 0 };
    const fixture = createServer((request, response) => {
      response.setHeader("Content-Type", "application/json");
      const path = new URL(request.url ?? "/", "http://localhost").pathname;
      if (path === "/rest/v1/games") {
        state.gamesRequests++;
        response.statusCode = state.gamesStatus;
        return response.end(JSON.stringify(state.gamesStatus === 200 ? [game] : { message: "Synthetic outage" }));
      }
      if (path === "/rest/v1/events") {
        state.eventsRequests++;
        return response.end(JSON.stringify([{ ...event, title: state.title }]));
      }
      response.writeHead(404).end();
    });
    fixture.listen(0, "127.0.0.1");
    await once(fixture, "listening");

    const app = spawn(process.execPath, [
      resolve("node_modules/next/dist/bin/next"), "start", appDir, "--hostname", "127.0.0.1", "--port", "0",
    ], {
      env: {
        ...process.env,
        SUPABASE_URL: `http://127.0.0.1:${(fixture.address() as AddressInfo).port}`,
        SUPABASE_PUBLISHABLE_KEY: "local-games-cache-fixture",
        SUPABASE_SECRET_KEY: "",
        TRACKING_SECRET: "",
      },
    });
    const closed = once(app, "close");
    let output = "";
    app.stdout.on("data", (chunk) => { output += chunk; });
    app.stderr.on("data", (chunk) => { output += chunk; });
    try {
      // Reading the startup output avoids warming the catalog through a health probe.
      await expect.poll(() => output, { timeout: 10_000 }).toMatch(/Ready in/);
      const origin = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (!origin) throw new Error(`Next.js did not report its local URL:\n${output}`);
      await provide({ origin, state });
    } finally {
      app.kill();
      await closed;
      await new Promise<void>((done) => fixture.close(() => done()));
      await rm(appDir, { recursive: true, force: true });
    }
  },
});

test("shares the games cache across IT and EN while fetching fresh events", async ({ browser, catalog }) => {
  for (const [index, locale] of locales.entries()) {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto(new URL(locale.path, catalog.origin).href);
      await expect(page.getByRole("heading", { name: catalog.state.title })).toBeVisible();
      await expect(page.getByLabel(locale.gameLabel).locator(`option[value="${game.slug}"]`)).toHaveText(game.name);
      expect(catalog.state.gamesRequests).toBe(1);
      expect(catalog.state.eventsRequests).toBe(index + 1);
      catalog.state.title = "Updated catalog cache tournament";
    } finally {
      await context.close();
    }
  }
});

for (const locale of locales) {
  test(`recovers from a cold games-cache 503 on ${locale.path}`, async ({ page, catalog }) => {
    catalog.state.gamesStatus = 503;
    const url = new URL(`${locale.path}?country=IT`, catalog.origin);
    await page.goto(url.href);
    const alert = page.getByRole("alert").and(page.getByText(locale.error, { exact: true }));
    await expect(alert).toBeVisible();
    await expect(page.getByRole("heading", { name: event.title })).toBeVisible();
    const option = page.getByLabel(locale.gameLabel).locator(`option[value="${game.slug}"]`);
    await expect(option).toHaveCount(0);
    const failedRequests = catalog.state.gamesRequests;
    expect(failedRequests).toBeGreaterThan(0);

    catalog.state.gamesStatus = 200;
    await page.getByRole("link", { name: locale.retry }).click();
    await expect(page).toHaveURL(url.href);
    await expect(alert).toHaveCount(0);
    await expect(option).toHaveText(game.name);
    await expect(page.getByRole("heading", { name: event.title })).toBeVisible();
    expect(catalog.state.gamesRequests).toBe(failedRequests + 1);
    expect(catalog.state.eventsRequests).toBe(2);
  });
}
