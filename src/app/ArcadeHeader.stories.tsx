import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { ArcadeHeader } from "./arcade-brand";

const meta = preview.meta({
  component: ArcadeHeader,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen" },
  args: { area: "catalog", locale: "it", alternateHref: "/en" },
});

export const ItalianCatalog = meta.story({
  async play({ canvas, userEvent }) {
    const language = canvas.getByLabelText("IT Lingua", { exact: true });
    await expect(language).toHaveTextContent("IT");
    await userEvent.click(language);
    await expect(canvas.getByRole("link", { name: /^English$/ })).toBeVisible();
  },
});

export const EnglishOrganizer = meta.story({
  args: { area: "organizer", locale: "en", alternateHref: "/organizer" },
  async play({ canvas, userEvent }) {
    const language = canvas.getByLabelText("EN Language", { exact: true });
    await expect(language).toHaveTextContent("EN");
    await userEvent.click(language);
    await expect(canvas.getByRole("link", { name: /Italiano/ })).toBeVisible();
  },
});

export const CssCheck = meta.story({
  args: { area: "login", showTheme: false, alternateHref: "/en/login" },
  async play({ canvas }) {
    await expect(canvas.getByRole("banner")).toHaveStyle({ borderBlockEndWidth: "1px" });
  },
});
