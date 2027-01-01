import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const eventId = "00000000-0000-4000-8000-000000000421";
const text = {
  it: {
    prefix: "", count: "Iscritti dichiarati", note: "Nota (facoltativa)", submit: "Invia report",
    save: "Salva modifiche", conflict: "Il report è stato aggiornato altrove.",
    review: "Salva il mio valore", useSaved: "Usa il valore salvato", saved: "Report salvato.",
  },
  en: {
    prefix: "/en", count: "Reported registrations", note: "Note (optional)", submit: "Submit report",
    save: "Save changes", conflict: "This report was updated elsewhere.",
    review: "Save my value", useSaved: "Use saved value", saved: "Report saved.",
  },
};

for (const { locale, width, theme, accept } of [
  { locale: "it", width: 360, theme: "midnight", accept: true },
  { locale: "en", width: 1440, theme: "light", accept: false },
] as const) {
  test(`reconciles conflicting tab edits in ${locale} at ${width}px`, async ({ page, context, request, baseURL }) => {
    const copy = text[locale];
    const marker = Buffer.from(`report-version-${randomUUID()}`).toString("base64url");
    const control = `http://127.0.0.1:3101/control/report-version?marker=${marker}`;
    const report = `${copy.prefix}/organizer/events/${eventId}/report`;
    const state = async () => (await request.get(control)).json();
    await signInFixture(context, baseURL!, marker);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    const other = await context.newPage();
    try {
      await page.goto(report);
      await expect(page.getByLabel(copy.count)).toHaveValue("");
      await page.getByLabel(copy.count).fill("8");
      await page.getByRole("button", { name: copy.submit, exact: true }).click();
      await expect(page.getByRole("status")).toHaveText(copy.saved);
      await Promise.all([page.goto(report), other.goto(report)]);
      await page.getByLabel(copy.count).fill("12");
      await page.getByLabel(copy.note).fill("First correction");
      await page.getByRole("button", { name: copy.save, exact: true }).click();
      await expect(page.getByRole("status")).toHaveText(copy.saved);
      await other.getByLabel(copy.count).fill("10");
      await other.getByLabel(copy.note).fill("Draft from the other tab");
      await other.getByRole("button", { name: copy.save, exact: true }).click();
      const conflict = other.getByRole("region", { name: copy.conflict });
      await expect(conflict).toBeFocused();
      await expect(conflict).toContainText("12");
      await expect(conflict).toContainText("First correction");
      await expect(other.getByLabel(copy.note)).toHaveValue("Draft from the other tab");
      expect(await state()).toEqual({ report: { count: 12, note: "First correction" }, version: 2 });
      await other.setViewportSize({ width, height: 900 });
      expect(await other.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await test.info().attach("version-conflict", { body: await other.screenshot(), contentType: "image/png" });
      if (accept) {
        await other.getByRole("button", { name: copy.useSaved }).click();
        await expect(conflict).toHaveCount(0);
        await expect(other.getByLabel(copy.count)).toBeFocused();
        await expect(other.getByLabel(copy.count)).toHaveValue("12");
        await expect(other.getByLabel(copy.note)).toHaveValue("First correction");
        expect((await state()).version).toBe(2);
      } else {
        await page.goto(report);
        await page.getByLabel(copy.count).fill("13");
        await page.getByRole("button", { name: copy.save, exact: true }).click();
        await expect(page.getByRole("status")).toHaveText(copy.saved);
        await other.getByRole("button", { name: copy.review }).click();
        await expect(conflict).toContainText("13");
        await expect(other.getByLabel(copy.count)).toHaveValue("10");
        await other.getByRole("button", { name: copy.review }).click();
        await expect(other.getByRole("status")).toHaveText(copy.saved);
        expect(await state()).toEqual({ report: { count: 10, note: "Draft from the other tab" }, version: 4 });
      }
    } finally {
      await request.delete(control);
    }
  });
}

test("retries a lost creation response and reconciles a capacity change without clamping", async ({
  page, context, request, baseURL,
}) => {
  const marker = Buffer.from(`report-capacity-${randomUUID()}`).toString("base64url");
  const control = `http://127.0.0.1:3101/control/report-version?marker=${marker}`;
  const report = `/en/organizer/events/${eventId}/report`;
  const state = async () => (await request.get(control)).json();
  await signInFixture(context, baseURL!, marker);
  try {
    await page.goto(report);
    const count = page.getByLabel(text.en.count);
    const warning = page.locator("#report-capacity-warning");
    await count.fill("1e2");
    await page.getByRole("button", { name: text.en.submit, exact: true }).click();
    await expect(count).toHaveAttribute("aria-invalid", "true");
    expect(await state()).toEqual({ report: null, version: null });
    await count.fill("40");
    await expect(warning).toContainText("capacity is 32");
    await count.fill("32");
    await expect(warning).toHaveCount(0);
    await count.fill("40");
    const url = new URL(report, baseURL).href;
    await page.route(url, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await route.fetch({ maxRedirects: 0 });
      await route.abort("connectionreset");
    });
    await page.getByRole("button", { name: text.en.submit, exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "The report could not be saved. Try again." })).toBeVisible();
    await expect(count).toHaveValue("40");
    expect(await state()).toEqual({ report: { count: 40, note: null }, version: 1 });
    await page.unroute(url);
    await expect(await request.patch(control, { data: { capacity: 16 } })).toBeOK();
    await page.getByRole("button", { name: text.en.submit, exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: text.en.saved })).toBeVisible();
    await expect(warning).toContainText("capacity is 16");
    await expect(count).toHaveValue("40");
    expect((await state()).version).toBe(1);
    await count.fill("0");
    await page.getByRole("button", { name: "Cancel changes" }).click();
    await expect(count).toHaveValue("40");
    expect((await state()).version).toBe(1);
    await count.fill("0");
    await page.getByRole("button", { name: text.en.save, exact: true }).click();
    await expect(page.getByRole("status")).toHaveText(text.en.saved);
    expect(await state()).toEqual({ report: { count: 0, note: null }, version: 2 });
  } finally {
    await request.delete(control);
  }
});
