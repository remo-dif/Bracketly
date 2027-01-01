import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const fixtureUrl = "http://127.0.0.1:3101/control/event-lifecycle";
const future = "2099-06-05T18:00:00.000Z";
const past = "2020-06-05T18:00:00.000Z";
const locales = [
  {
    prefix: "", title: "Titolo", date: "Data e ora locali", zone: "Fuso orario dell’evento",
    save: "Salva modifiche", saved: "Modifiche salvate.", report: "Modifica report",
    reported: "Hai già inviato un report.", started: "L’evento è iniziato.",
    rejected: "L’orario non è stato modificato.", invalid: "Scegli una data e un’ora future.",
    reportCount: "Iscritti dichiarati", saveReport: "Salva modifiche",
  },
  {
    prefix: "/en", title: "Tournament name", date: "Local date and time", zone: "Event time zone",
    save: "Save changes", saved: "Changes saved.", report: "Edit report",
    reported: "A report has been submitted.", started: "The event has started.",
    rejected: "The schedule was not changed.", invalid: "Choose a future date and time.",
    reportCount: "Reported registrations", saveReport: "Save changes",
  },
] as const;

for (const copy of locales) {
  for (const width of [360, 1440]) {
    test(`event lifecycle in ${copy.prefix || "/"} at ${width}px`, async ({ page, context, request, baseURL }) => {
      const id = randomUUID();
      const marker = Buffer.from(`lifecycle-${id}`).toString("base64url");
      const control = `${fixtureUrl}?marker=${marker}`;
      const editor = `${copy.prefix}/organizer/events/${id}`;
      const configure = async (startsAt: string, count: number | null) => {
        expect((await request.post(control, { data: { id, startsAt, count } })).ok()).toBe(true);
      };
      const state = async () => (await request.get(control)).json();
      await signInFixture(context, baseURL!, marker);
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      try {
        await configure(future, null);
        await page.goto(editor);
        const title = page.getByLabel(copy.title, { exact: true });
        const date = page.getByLabel(copy.date);
        const zone = page.getByLabel(copy.zone);
        const save = page.getByRole("button", { name: copy.save, exact: true });
        await expect(date).toBeEditable();
        await test.info().attach("upcoming-editor", { body: await page.screenshot(), contentType: "image/png" });
        await title.fill("Updated lifecycle tournament");
        await date.fill(past.slice(0, 16));
        await save.click();
        await expect(page.getByText(copy.invalid, { exact: true })).toBeVisible();
        await expect(title).toHaveValue("Updated lifecycle tournament");
        expect((await state()).event.starts_at).toBe(future);
        await date.fill("2099-06-06T19:00");
        await save.click();
        await expect(page.getByRole("status")).toHaveText(copy.saved);
        await page.goto(editor);
        await expect(date).toHaveValue("2099-06-06T19:00");
        expect((await state()).event.id).toBe(id);

        // The schedule crosses the start boundary while the form is open.
        expect((await request.patch(control, { data: { startsAt: past } })).ok()).toBe(true);
        await title.fill("Draft preserved after schedule rejection");
        await date.fill("2099-06-07T20:00");
        await save.click();
        await expect(page.getByText(copy.rejected, { exact: false })).toBeFocused();
        await expect(page.getByText(copy.started, { exact: false })).toBeVisible();
        await expect(date).toHaveValue(past.slice(0, 16));
        await expect(date).not.toBeEditable();
        await expect(zone).not.toBeEditable();
        await expect(title).toHaveValue("Draft preserved after schedule rejection");
        await test.info().attach("started-editor", { body: await page.screenshot(), contentType: "image/png" });
        await save.click();
        await expect(page.getByRole("status")).toHaveText(copy.saved);
        await test.info().attach("descriptive-edit-confirmed", { body: await page.screenshot(), contentType: "image/png" });
        expect((await state()).event).toMatchObject({ id, starts_at: past, title: "Draft preserved after schedule rejection" });

        await configure(future, 0);
        await page.goto(editor);
        await expect(page.getByText(copy.reported, { exact: false })).toBeVisible();
        await expect(date).not.toBeEditable();
        await expect(zone).not.toBeEditable();
        for (const viewport of width === 360 ? [320, 360, 390] : [768, 1440]) {
          await page.setViewportSize({ width: viewport, height: 900 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport);
        }
        await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
        await test.info().attach("reported-editor", { body: await page.screenshot(), contentType: "image/png" });
        await page.getByRole("link", { name: copy.report, exact: true }).click();
        await expect(page.getByRole("status").getByText("0", { exact: true })).toBeVisible();
        await page.getByLabel(copy.reportCount, { exact: true }).fill("4");
        await page.getByRole("button", { name: copy.saveReport, exact: true }).click();
        await expect(page).toHaveURL(`${baseURL}${copy.prefix}/organizer?status=report-saved`);
        await page.goto(`${editor}/report`);
        await expect(page.getByRole("status").getByText("4", { exact: true })).toBeVisible();
        await test.info().attach("report-correction-confirmed", { body: await page.screenshot(), contentType: "image/png" });
        expect((await state()).event.starts_at).toBe(future);
      } finally {
        await request.delete(control);
      }
    });
  }
}
