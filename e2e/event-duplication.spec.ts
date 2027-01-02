import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const copies = {
  it: {
    prefix: "", duplicate: "Duplica evento", timestamp: "Data e ora locali", title: "Titolo",
    game: "Gioco", link: "Link di iscrizione", publish: "Pubblica nuovo evento", cancel: "Annulla",
    future: "Scegli una data e un’ora future.", error: "Non è stato possibile salvare l’evento. Riprova.",
    published: "Evento pubblicato.",
  },
  en: {
    prefix: "/en", duplicate: "Duplicate event", timestamp: "Local date and time", title: "Tournament name",
    game: "Game", link: "Registration link", publish: "Publish new event", cancel: "Cancel",
    future: "Choose a future date and time.", error: "The event could not be saved. Try again.",
    published: "Event published.",
  },
};

const scenarios = [
  { locale: "it", width: 360, theme: "dark", lifecycle: "active", failure: null },
  { locale: "en", width: 390, theme: "midnight", lifecycle: "zero", failure: "before" },
  { locale: "en", width: 1440, theme: "light", lifecycle: "cancelled", failure: "after" },
  { locale: "it", width: 768, theme: "system", lifecycle: "reported", failure: null },
  { locale: "en", width: 320, theme: "dark", lifecycle: "legacy", failure: null },
] as const;

for (const { locale, width, theme, lifecycle, failure } of scenarios) {
  test(`duplicates an owned ${lifecycle} event in ${locale} at ${width}px`, async ({
    page, context, request, baseURL,
  }) => {
    const copy = copies[locale];
    const id = randomUUID();
    const marker = Buffer.from(`duplication-${id}`).toString("base64url");
    const control = `http://127.0.0.1:3101/control/event-duplication?id=${id}`;
    const dashboard = `${copy.prefix}/organizer`;
    const preparation = `${dashboard}/events/${id}/duplicate`;
    const localDate = new Date(Date.UTC(2080, 0, 1 + Number.parseInt(id.slice(0, 7), 16) % 20_000)).toISOString().slice(0, 10);
    const future = `${localDate}T18:00`;
    const registration = "https://example.com/new-edition";
    await expect(await request.post(control, { data: { marker, lifecycle, failure } })).toBeOK();
    const state = async () => (await request.get(control)).json();
    const initial = await state();

    try {
      await page.goto(preparation);
      await expect(page).toHaveURL(new RegExp(`${copy.prefix}/login`));
      await signInFixture(context, baseURL!, "Zml4dHVyZQ");
      await page.goto(preparation);
      await expect(page.getByRole("button", { name: copy.publish })).toHaveCount(0);
      await signInFixture(context, baseURL!, marker);
      if (lifecycle === "active") {
        await page.goto(`${dashboard}/events/not-a-uuid/duplicate`);
        await expect(page.getByRole("button", { name: copy.publish })).toHaveCount(0);
      }
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
      await page.setViewportSize({ width, height: width < 800 ? 800 : 900 });
      await page.goto(dashboard);
      await page.getByRole("link", { name: `${copy.duplicate}: ${initial.source.title}` }).click();
      await expect(page).toHaveURL(`${baseURL}${preparation}`);
      await expect(page.getByRole("heading", { name: copy.duplicate })).toBeVisible();
      const title = page.getByLabel(copy.title, { exact: true });
      const date = page.getByLabel(copy.timestamp);
      const url = page.getByLabel(copy.link);
      const game = page.getByLabel(copy.game, { exact: true });
      const publish = page.getByRole("button", { name: copy.publish });
      await expect(title).toHaveValue(initial.source.title);
      await expect(date).toHaveValue("");
      await expect(url).toHaveValue("");
      await expect(game).toHaveValue(lifecycle === "legacy" ? "" : initial.source.game_id);
      expect(await page.content()).not.toContain(initial.source.registration_url);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await test.info().attach("prefilled-duplication", { body: await page.screenshot(), contentType: "image/png" });

      await title.fill("Discard this draft");
      await page.getByRole("link", { name: copy.cancel, exact: true }).click();
      expect((await state()).writes).toBe(0);
      await page.goto(`${preparation}?page=2`);
      await expect(page.getByRole("link", { name: copy.cancel, exact: true })).toHaveAttribute("href", `${dashboard}?page=2`);
      if (lifecycle === "active") {
        await date.fill(future);
        await url.fill(registration);
        await context.clearCookies({ name: "sb-127-auth-token" });
        await publish.click();
        await expect(page).toHaveURL(new RegExp(`${copy.prefix}/login`));
        expect((await state()).writes).toBe(0);
        await signInFixture(context, baseURL!, marker);
      }
      await page.goto(preparation);
      if (lifecycle === "legacy") await game.selectOption({ label: "Fixture Fighter" });
      if (lifecycle === "active") {
        await expect(await request.patch(control, { data: { title: "Source edited in another tab", cancelled_at: "2035-02-01T18:00:00Z" } })).toBeOK();
        await expect(title).toHaveValue(initial.source.title);
      }
      const sourceBeforePublish = (await state()).source;
      const newTitle = `New occurrence ${id.slice(0, 6)}`;
      await title.fill(newTitle);
      await date.fill("2020-06-07T18:00");
      await url.fill(registration);
      await publish.click();
      await expect(page.getByText(copy.future, { exact: true })).toBeVisible();
      await expect(title).toHaveValue(newTitle);
      expect((await state()).writes).toBe(0);
      await date.fill(future);
      if (failure === "before") {
        await publish.click();
        await expect(page.getByText(copy.error, { exact: true })).toBeFocused();
        await expect(title).toHaveValue(newTitle);
        await expect(url).toHaveValue(registration);
        expect((await state()).events).toEqual([]);
      }

      // Re-deliver the same bound action to simulate an uncertain response.
      const redirects: (string | undefined)[] = [];
      await page.route(`${baseURL}${preparation}`, async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        for (let attempt = 0; attempt < 2; attempt++) {
          const response = await route.fetch({ maxRedirects: 0 });
          redirects.push(response.headers()["x-action-redirect"] ?? response.headers().location);
          if (attempt === 1) await route.fulfill({ response });
        }
      });
      await publish.click();
      await expect(page).toHaveURL(`${baseURL}${dashboard}?status=published`);
      await expect(page.getByRole("status")).toHaveText(copy.published);
      expect(redirects).toEqual([expect.stringContaining("status=published"), expect.stringContaining("status=published")]);
      const published = await state();
      expect(published.source).toEqual(sourceBeforePublish);
      expect(published.events).toHaveLength(1);
      const [event] = published.events;
      expect(event.id).not.toBe(id);
      expect(event).toMatchObject({ title: newTitle, registration_url: registration, description: initial.source.description });
      expect(event.cancelled_at).toBeUndefined();
      const newCard = page.getByRole("article").filter({ has: page.getByRole("heading", { name: newTitle }) });
      await expect(newCard.locator("dd")).toHaveText([locale === "it" ? "Non disponibile" : "Unavailable", "0", "0"]);
      if (sourceBeforePublish.cancelled_at) {
        const sourceCard = page.getByRole("article").filter({ has: page.getByRole("heading", { name: sourceBeforePublish.title }) });
        await expect(sourceCard.getByText(locale === "it" ? "Annullato" : "Cancelled", { exact: true })).toBeVisible();
      }
      await test.info().attach("independent-occurrence", { body: await page.screenshot(), contentType: "image/png" });
      await page.goto(`${copy.prefix || "/"}?date=${localDate}`);
      await expect(page.getByRole("heading", { name: newTitle })).toBeVisible();
      await page.goto(`${copy.prefix}/events/${event.id}`);
      await expect(page.getByRole("heading", { name: newTitle })).toBeVisible();
      const signup = page.locator(`a[href^="/go/${event.id}?"]`);
      const tracked = await request.get(new URL((await signup.getAttribute("href"))!, baseURL).href, { maxRedirects: 0 });
      expect(tracked.status()).toBe(303);
      expect(tracked.headers().location).toBe(registration);
      await expect.poll(async () => {
        const samples: Array<{ event_id: string; kind: string }> = await (await request.get("http://127.0.0.1:3101/metrics")).json();
        return samples.some((sample) => sample.event_id === event.id && sample.kind === "click")
          && !samples.some((sample) => sample.event_id === id);
      }).toBe(true);

      if (lifecycle === "active") {
        await page.goto(preparation);
        await expect(title).toHaveValue(sourceBeforePublish.title);
        await date.fill(future);
        await url.fill(registration);
        await publish.click();
        await expect(page).toHaveURL(`${baseURL}${dashboard}?status=published`);
        const second = await state();
        expect(second.events).toHaveLength(2);
        expect(second.events[1].id).not.toBe(event.id);
        expect(second.source).toEqual(sourceBeforePublish);
      }
    } finally {
      await request.delete(control);
    }
  });
}

test("records a paired local workflow sample for creation and duplication", async ({ browser, request, baseURL }) => {
  test.setTimeout(60_000);
  const samples: Array<{ mode: "manual" | "duplicate"; entryFields: number; completionMs: number; pendingMs: number }> = [];
  for (let index = 0; index < 6; index++) {
    const id = randomUUID();
    const marker = Buffer.from(`duplication-benchmark-${id}`).toString("base64url");
    const control = `http://127.0.0.1:3101/control/event-duplication?id=${id}`;
    const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
    await expect(await request.post(control, { data: { marker, lifecycle: "active" } })).toBeOK();
    try {
      await signInFixture(context, baseURL!, marker);
      const { source } = await (await request.get(control)).json();
      const page = await context.newPage();
      const order = index % 2 === 0 ? ["manual", "duplicate"] as const : ["duplicate", "manual"] as const;
      for (const mode of order) {
        const path = mode === "manual" ? "/en/organizer/events/new" : `/en/organizer/events/${id}/duplicate`;
        await page.goto(path);
        await expect(page.getByRole("heading", { name: mode === "manual" ? "New event" : "Duplicate event" })).toBeVisible();
        const startedAt = performance.now();
        let entryFields = 0;
        if (mode === "manual") {
          await page.getByLabel("Tournament name").fill(source.title);
          await page.getByLabel("Game", { exact: true }).selectOption(source.game_id);
          await page.getByLabel("Format", { exact: true }).selectOption(source.format);
          await page.getByLabel("Capacity").fill(String(source.capacity));
          await page.getByLabel("Short description").fill(source.description);
          entryFields += 5;
        }
        await page.getByLabel("Local date and time").fill("2099-06-07T18:00");
        await page.getByLabel("Registration link").fill("https://example.com/new-edition");
        entryFields += 2;
        const release = Promise.withResolvers<void>();
        await page.route(path, async (route) => {
          if (route.request().method() === "POST") await release.promise;
          await route.continue();
        });
        const submit = page.getByRole("button", { name: mode === "manual" ? "Publish event" : "Publish new event" });
        let pendingMs: number;
        const clickedAt = performance.now();
        try {
          await submit.click();
          await expect(page.getByRole("button", { name: "Publishing…" })).toBeDisabled();
          pendingMs = performance.now() - clickedAt;
        } finally {
          release.resolve();
        }
        await expect(page.getByRole("status")).toHaveText("Event published.");
        await page.unroute(path);
        samples.push({ mode, entryFields, completionMs: Math.round(performance.now() - startedAt), pendingMs: Math.round(pendingMs) });
      }
      expect((await (await request.get(control)).json()).events).toHaveLength(2);
    } finally {
      await context.close();
      await request.delete(control);
    }
  }
  const evidence = JSON.stringify({ browser: browser.version(), samples });
  console.log(evidence);
  await test.info().attach("local-workflow-samples", { body: evidence, contentType: "application/json" });
});
