import { expect, waitFor } from "storybook/test";
import preview from "../../../../.storybook/preview";
import * as ThemeSwitcherStories from "../../../components/ThemeSwitcher.stories";
import { SettingsView } from "./settings-view";

const meta = preview.meta({
  component: SettingsView,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    docs: {
      description: {
        component: "The settings view renders browser-local language and theme preferences. The organizer route checks the session before rendering it. The account link opens a separate confirmation flow.",
      },
    },
  },
});

export const Italian = meta.story({
  args: { locale: ThemeSwitcherStories.Italian.input.args.locale ?? "it" },
  async play({ canvas, userEvent }) {
    await expect(canvas.getByRole("heading", { name: "Impostazioni account", level: 1 })).toBeVisible();
    const language = canvas.getByRole("group", { name: "Lingua" });
    await expect(language.querySelector("[aria-current='true']")).toHaveTextContent("Italiano");
    await expect(canvas.getByRole("link", { name: "English" })).toHaveAttribute(
      "href", "/language?locale=en&next=%2Forganizer%2Fsettings",
    );
    await expect(canvas.getByRole("link", { name: "Cancella account" })).toHaveAttribute(
      "href", "/organizer/settings/delete-account",
    );

    const theme = canvas.getByRole("combobox", { name: "Tema" });
    const initial = (theme as HTMLSelectElement).value;
    try {
      await userEvent.selectOptions(theme, "midnight");
      await waitFor(() => expect(theme.ownerDocument.documentElement).toHaveAttribute("data-theme", "midnight"));
    } finally {
      await userEvent.selectOptions(theme, initial);
    }
  },
});

export const English = meta.story({
  args: { locale: ThemeSwitcherStories.English.input.args.locale ?? "en" },
  async play({ canvas }) {
    await expect(canvas.getByRole("heading", { name: "Account settings", level: 1 })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Italiano" })).toHaveAttribute(
      "href", "/language?locale=it&next=%2Forganizer%2Fsettings",
    );
    await expect(canvas.getByRole("link", { name: "Delete account" })).toHaveAttribute(
      "href", "/en/organizer/settings/delete-account",
    );
  },
});
