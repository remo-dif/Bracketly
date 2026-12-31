import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

const languages = [
  {
    prefix: "", locale: "IT", empty: "Non hai ancora pubblicato eventi.",
    missing: "Il profilo organizzatore non è disponibile. Accedi con Discord per configurarlo.",
    signIn: "Accedi con Discord", retry: "Riprova",
  },
  {
    prefix: "/en", locale: "EN", empty: "You haven’t published any events yet.",
    missing: "Your organizer profile is missing. Sign in with Discord to set it up.",
    signIn: "Sign in with Discord", retry: "Try again",
  },
];

for (const language of languages) {
  for (const mode of ["populated", "empty", "missing", "error"] as const) {
    test(`dashboard lookup order for ${mode} in ${language.locale}`, async ({ page, context, baseURL, request }) => {
      const marker = Buffer.from(`dashboard-lookup-${randomUUID()}`).toString("base64url");
      const control = `http://127.0.0.1:3101/control/dashboard-lookup?marker=${marker}`;
      const dashboard = `${language.prefix}/organizer`;

      await signInFixture(context, baseURL!, marker);
      await expect(await request.post(`${control}&mode=${mode}`)).toBeOK();

      try {
        await page.goto(dashboard);
        const main = page.getByRole("main");
        if (mode === "missing") {
          await expect(page).toHaveURL(`${baseURL}${language.prefix}/login?status=organizer-missing`);
          await expect(main.getByRole("alert")).toHaveText(language.missing);
          await expect(main.getByRole("button", { name: language.signIn })).toBeVisible();
          await page.reload();
          await expect(page).toHaveURL(`${baseURL}${language.prefix}/login?status=organizer-missing`);
          await expect(main.getByRole("alert")).toHaveText(language.missing);
        } else {
          await expect(page).toHaveURL(`${baseURL}${dashboard}`);
          if (mode === "populated") await expect(main.getByRole("article")).toHaveCount(2);
          if (mode === "empty") await expect(main.getByText(language.empty)).toBeVisible();
          if (mode === "error") await expect(main.getByRole("alert").getByRole("link", { name: language.retry })).toBeVisible();
        }
        const calls = await request.get(control);
        await expect(calls).toBeOK();
        expect(await calls.json()).toEqual(mode === "empty" || mode === "missing"
          ? ["dashboard", "organizer"]
          : ["dashboard"]);
      } finally {
        await expect(await request.delete(control)).toBeOK();
      }
    });
  }
}
