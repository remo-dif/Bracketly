import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

for (const locale of ["it", "en"] as const) {
  for (const width of [360, 1440]) {
    test(`deletes only the reverified account in ${locale} at ${width}px`, async ({ page, context, request, baseURL }) => {
      const prefix = locale === "it" ? "" : "/en";
      const path = `${prefix}/organizer/settings/delete-account`;
      const id = randomUUID();
      const otherId = randomUUID();
      const marker = randomUUID();
      const otherMarker = randomUUID();
      const fixture = (value: string) => `http://127.0.0.1:3101/control/account-deletion?marker=${value}`;
      const state = () => request.get(fixture(marker)).then((response) => response.json());
      const verify = locale === "it" ? "Verifica con Discord" : "Verify with Discord";
      const submit = locale === "it" ? "Cancella definitivamente" : "Permanently delete account";
      const done = locale === "it" ? "Account Bracketly cancellato" : "Bracketly account deleted";
      const pending = locale === "it" ? "Cancellazione in corso…" : "Deleting account…";
      await expect(await request.post(fixture(marker), { data: { id, reject: locale === "en" } })).toBeOK();
      await expect(await request.post(fixture(otherMarker), { data: { id: otherId } })).toBeOK();

      try {
        await page.setViewportSize({ width, height: 800 });
        await signInFixture(context, baseURL!, marker, id);
        await context.addCookies([{
          url: baseURL!, name: "bracketly-deletion-confirmed", value: `${id}:${Date.now() + 300000}:${"a".repeat(64)}`,
        }]);
        await page.goto(`${path}?status=review`);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const impact = page.getByRole("region", { name: locale === "it" ? "Cosa viene rimosso" : "What will be removed" });
        await expect(impact.getByText("2", { exact: true })).toBeVisible();
        await expect(impact.getByText("1", { exact: true })).toBeVisible();
        const verification = page.getByRole("region", { name: locale === "it" ? "Verifica la tua identità" : "Verify your identity" });
        const impactBox = (await impact.boundingBox())!;
        const verificationBox = (await verification.boundingBox())!;
        if (width === 360) {
          expect(verificationBox.y).toBeGreaterThanOrEqual(impactBox.y + impactBox.height);
        } else {
          expect(verificationBox.y).toBe(impactBox.y);
          expect(verificationBox.x).toBeGreaterThanOrEqual(impactBox.x + impactBox.width);
        }
        await expect(page.getByRole("checkbox")).toBeDisabled();
        await expect(page.getByRole("button", { name: submit, exact: true })).toBeDisabled();
        expect((await state()).calls).toEqual([]);

        await page.route("http://127.0.0.1:3101/auth/v1/authorize?**", async (route) => {
          const url = new URL(route.request().url());
          expect(url.searchParams.get("provider")).toBe("discord");
          expect(url.searchParams.get("redirect_to")).toBe(new URL("/auth/account-deletion", baseURL).href);
          expect(url.searchParams.get("code_challenge")).toBeTruthy();
          return route.fulfill({ status: 303, headers: { location: new URL(`/auth/account-deletion?code=${marker}`, baseURL).href } });
        });
        await page.getByRole("button", { name: verify }).click();
        await expect(page).toHaveURL(new RegExp(`${path}\\?status=review$`));
        const confirm = page.getByRole("checkbox");
        await expect(confirm).toBeVisible();

        // An unchecked form must never reach the admin delete endpoint.
        await expect(page.getByRole("button", { name: submit, exact: true })).toBeDisabled();
        await expect(confirm).not.toBeChecked();
        expect((await state()).calls).toEqual([]);

        await confirm.check();
        await page.getByRole("button", { name: submit, exact: true }).click();
        await expect(page.getByRole("button", { name: pending, exact: true })).toBeDisabled();
        await expect(page.getByRole("heading", { name: done })).toHaveCount(0);
        if (locale === "en") {
          await expect(page.getByRole("alert").filter({ hasText: "We could not confirm the deletion. Try again." })).toBeVisible();
          expect((await state()).deleted).toBe(false);
          await confirm.check();
          await page.getByRole("button", { name: submit, exact: true }).click();
        }

        await expect(page.getByRole("heading", { name: done })).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`${prefix}/account-deleted(?:\\?|$)`));
        await expect(page.getByRole("link", { name: locale === "it" ? "Vai al catalogo" : "Go to the catalog" }))
          .toHaveAttribute("href", prefix || "/");
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        expect(await state()).toMatchObject({ deleted: true, calls: locale === "en" ? [id, id] : [id] });
        expect((await context.cookies()).map(({ name }) => name).filter((name) => name.startsWith("sb-127-auth-token"))).toEqual([]);
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${prefix}/login(?:\\?|$)`));

        await signInFixture(context, baseURL!, otherMarker, otherId);
        await page.goto(path);
        await expect(page.getByRole("button", { name: verify })).toBeVisible();
        expect(await request.get(fixture(otherMarker)).then((response) => response.json())).toMatchObject({
          deleted: false, calls: [],
        });
      } finally {
        await Promise.all([request.delete(fixture(marker)), request.delete(fixture(otherMarker))]);
      }
    });
  }
}

test("Discord reauthentication with another account cannot authorize deletion", async ({ page, context, request, baseURL }) => {
  const id = randomUUID();
  const marker = randomUUID();
  const fixture = `http://127.0.0.1:3101/control/account-deletion?marker=${marker}`;
  await expect(await request.post(fixture, { data: { id, mismatch: true } })).toBeOK();

  try {
    await signInFixture(context, baseURL!, marker, id);
    await page.route("http://127.0.0.1:3101/auth/v1/authorize?**", (route) =>
      route.fulfill({ status: 303, headers: { location: new URL(`/auth/account-deletion?code=${marker}`, baseURL).href } }));
    await page.goto("/organizer/settings/delete-account");
    await page.getByRole("button", { name: "Verifica con Discord" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Verifica Discord non completata." })).toBeVisible();
    expect((await context.cookies()).some(({ name }) => name === "bracketly-deletion-confirmed")).toBe(false);
    expect(await request.get(fixture).then((response) => response.json())).toMatchObject({ deleted: false, calls: [] });
  } finally {
    await request.delete(fixture);
  }
});
