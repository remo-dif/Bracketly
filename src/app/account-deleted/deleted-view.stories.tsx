import { expect } from "storybook/test";
import preview from "../../../.storybook/preview";
import { DeletedView } from "./deleted-view";

const meta = preview.meta({
  component: DeletedView,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    docs: {
      description: {
        component: "The confirmation page follows a successful deletion. Its catalog link preserves the active language.",
      },
    },
  },
});

export const Italian = meta.story({
  args: { locale: "it" },
  async play({ canvas }) {
    await expect(canvas.getByText("Cancellazione completata")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Vai al catalogo" })).toHaveAttribute("href", "/");
  },
});

export const English = meta.story({
  args: { locale: "en" },
  async play({ canvas }) {
    await expect(canvas.getByText("Deletion complete")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Go to the catalog" })).toHaveAttribute("href", "/en");
  },
});
