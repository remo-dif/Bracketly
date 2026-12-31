import { expect, test, type Locator } from "@playwright/test";
import { signInFixture } from "./organizer-fixture";

async function textContrast(locator: Locator) {
  return locator.evaluate((root) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgb = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data;
    };
    const luminance = (color: Uint8ClampedArray) => {
      const channels = Array.from(color.slice(0, 3), (value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const results = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const element = node.parentElement;
      if (!text || !element || !element.getClientRects().length || element.closest('[aria-hidden="true"]')) continue;
      const style = getComputedStyle(element);
      let surface: HTMLElement | null = element;
      let background = rgb(style.backgroundColor);
      while (surface.parentElement && !background[3]) {
        surface = surface.parentElement;
        background = rgb(getComputedStyle(surface).backgroundColor);
      }
      const foreground = luminance(rgb(style.color));
      const behind = luminance(background);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.67 && Number(style.fontWeight) >= 700);
      results.push({ text, ratio: (Math.max(foreground, behind) + 0.05) / (Math.min(foreground, behind) + 0.05),
        minimum: large ? 3 : 4.5 });
    }
    return results;
  });
}

const themes = [
  { preference: "light", colorScheme: "light", resolved: "light" },
  { preference: "dark", colorScheme: "dark", resolved: "dark" },
  { preference: "midnight", colorScheme: "dark", resolved: "midnight" },
  { preference: "system", colorScheme: "light", resolved: "light" },
  { preference: "system", colorScheme: "dark", resolved: "dark" },
] as const;

for (const { preference, colorScheme, resolved } of themes) {
  test(`organizer dashboard text has sufficient contrast in ${preference} (${colorScheme})`, async ({
    page, context, baseURL, request,
  }, testInfo) => {
    await signInFixture(context, baseURL!);
    await page.emulateMedia({ colorScheme });
    await page.addInitScript((theme) => localStorage.setItem("theme", theme), preference);
    await page.goto("/en/organizer?status=logout-failed");
    await expect(page.locator("html")).toHaveAttribute("data-theme", resolved);
    const dashboard = page.getByRole("main");
    await expect(dashboard.getByRole("article")).toHaveCount(2);
    await expect(dashboard.getByRole("alert")).toBeVisible();

    const publish = dashboard.getByRole("link", { name: "New event" });
    const signOut = dashboard.getByRole("button", { name: "Sign out" });
    const normal = await textContrast(dashboard);
    await publish.hover();
    const publishHover = await textContrast(publish);
    await signOut.hover();
    const signOutHover = await textContrast(signOut);

    const marker = Buffer.from(`contrast-${preference}-${colorScheme}`).toString("base64url");
    const control = `http://127.0.0.1:3101/control/dashboard-status?marker=${marker}`;
    await signInFixture(context, baseURL!, marker);
    await expect(await request.get(`${control}&status=503`)).toBeOK();
    try {
      await page.goto("/en/organizer");
      await expect(dashboard.getByRole("link", { name: "Try again" })).toBeVisible();
      const error = await textContrast(dashboard.getByRole("alert"));
      const results = [...normal, ...publishHover, ...signOutHover, ...error];
      await testInfo.attach("dashboard text contrast", { body: JSON.stringify(results), contentType: "application/json" });
      expect(results.filter(({ ratio, minimum }) => ratio < minimum)).toEqual([]);
    } finally {
      await expect(await request.get(`${control}&status=200`)).toBeOK();
    }
  });
}
