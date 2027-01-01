import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const locales = {
  it: {
    prefix: "", cancel: "Annulla evento", keep: "Mantieni evento", confirm: "Conferma annullamento",
    status: "Annullato", notice: "Questo evento è stato annullato.", register: "Iscriviti",
    failed: "Non è stato possibile confermare l’annullamento.",
  },
  en: {
    prefix: "/en", cancel: "Cancel event", keep: "Keep event", confirm: "Confirm cancellation",
    status: "Cancelled", notice: "This event has been cancelled.", register: "Register",
    failed: "Cancellation could not be confirmed.",
  },
};

const scenarios = [
  { locale: "it", width: 360, theme: "dark", failure: null },
  { locale: "en", width: 1440, theme: "light", failure: "before" },
  { locale: "it", width: 320, theme: "midnight", failure: "after" },
  { locale: "en", width: 390, theme: "system", failure: null },
  { locale: "it", width: 768, theme: "light", failure: null },
] as const;

for (const { locale, width, theme, failure } of scenarios) {
  test(`cancellation in ${locale} at ${width}px, ${theme}, ${failure ?? "success"}`, async ({
    page, context, request, baseURL,
  }) => {
    const copy = locales[locale];
    const id = randomUUID();
    const marker = Buffer.from(`cancellation-${id}`).toString("base64url");
    const localDate = new Date(Date.UTC(2080, 0, 1 + Number.parseInt(id.slice(0, 7), 16) % 20_000)).toISOString().slice(0, 10);
    const control = `http://127.0.0.1:3101/control/event-cancellation?id=${id}`;
    const title = `Cancellation tournament ${localDate}`;
    const detail = `${copy.prefix}/events/${id}`;
    const dashboard = `${copy.prefix}/organizer`;
    const state = async () => (await request.get(control)).json();
    await expect(await request.post(control, { data: { marker, failure, localDate } })).toBeOK();
    try {
      await page.setViewportSize({ width, height: width < 800 ? 800 : 900 });
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
      await page.goto(`${copy.prefix || "/"}?date=${localDate}`);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await page.goto(detail);
      const register = page.getByRole("link", { name: copy.register });
      const href = await register.getAttribute("href");
      const token = await page.locator("[data-view-token]").getAttribute("data-view-token");
      expect(href).toBeTruthy();
      expect(token).toBeTruthy();

      await signInFixture(context, baseURL!, marker);
      await page.goto(dashboard);
      const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: title }) });
      const trigger = card.getByRole("button", { name: copy.cancel });
      const dialog = page.getByRole("dialog");
      const staleEditor = await context.newPage();
      const editorUrl = `${dashboard}/events/${id}`;
      await staleEditor.goto(editorUrl);
      const draft = staleEditor.getByLabel(locale === "it" ? "Titolo" : "Tournament name", { exact: true });
      await draft.fill("Unsaved draft");
      await trigger.click();
      await expect(dialog.getByRole("button", { name: copy.keep })).toBeFocused();
      await expect(dialog.getByText(title, { exact: true })).toBeVisible();
      await page.keyboard.press("Tab");
      const confirm = dialog.getByRole("button", { name: copy.confirm });
      await expect(confirm).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      expect((await state()).calls).toBe(0);

      await trigger.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await test.info().attach("cancellation-confirmation", { body: await dialog.screenshot(), contentType: "image/png" });
      await confirm.click();
      await expect(confirm).toBeDisabled();
      await expect(dialog.getByRole("status")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeVisible();
      await expect(await request.patch(control)).toBeOK();
      if (failure) {
        await expect(dialog.getByRole("alert")).toContainText(copy.failed);
        const firstAttempt = await state();
        expect(Boolean(firstAttempt.event.cancelled_at)).toBe(failure === "after");
        await confirm.click();
        if (failure === "after") {
          expect((await state()).event.cancelled_at).toBe(firstAttempt.event.cancelled_at);
        }
      }

      await expect(dialog).toBeHidden();
      await expect(card.getByText(copy.status, { exact: true })).toBeVisible();
      await test.info().attach("cancelled-dashboard-card", { body: await card.screenshot(), contentType: "image/png" });
      await expect(card.getByRole("heading", { name: title })).toBeFocused();
      await expect(card.getByRole("link")).toHaveCount(1);
      await expect(card.getByRole("link", { name: locale === "it" ? /Duplica evento/ : /Duplicate event/ })).toBeVisible();
      await expect(card.locator("dd")).toHaveText([locale === "it" ? "Non disponibile" : "Unavailable", "2", "3"]);
      expect((await state()).calls).toBe(failure ? 2 : 1);
      await staleEditor.getByRole("button", { name: locale === "it" ? "Salva modifiche" : "Save changes" }).click();
      await expect(staleEditor.getByText(copy.notice, { exact: true })).toBeFocused();
      await expect(draft).toHaveValue("Unsaved draft");
      expect((await state()).event.title).toBe(title);
      await staleEditor.close();
      await page.reload();
      await expect(card.getByText(copy.status, { exact: true })).toBeVisible();

      await page.goto(`${copy.prefix || "/"}?date=${localDate}`);
      await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
      await page.goto(detail);
      await expect(page.getByText(copy.notice, { exact: true })).toBeVisible();
      await test.info().attach("public-cancellation-notice", { body: await page.screenshot(), contentType: "image/png" });
      await expect(register).toHaveCount(0);
      await expect(page.locator("[data-view-token]")).toHaveCount(0);
      expect(await page.content()).not.toContain("https://example.com/signup");

      const oldLink = await request.get(new URL(href!, baseURL).href, { maxRedirects: 0 });
      expect(oldLink.status()).toBe(404);
      const trackedView = await request.post(`${baseURL}/api/event-views`, {
        headers: { origin: baseURL! },
        data: [{ eventId: id, token, source: "direct" }],
      });
      expect(trackedView.status()).toBe(204);
      await expect.poll(async () => (await state()).rejectedMetrics).toBe(1);
    } finally {
      await request.delete(control);
    }
  });
}
