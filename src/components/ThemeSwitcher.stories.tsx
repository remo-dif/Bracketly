import { expect, waitFor } from "storybook/test";
import preview from "../../.storybook/preview";
import { ThemeSwitcher } from "./ThemeSwitcher";

const meta = preview.meta({
  component: ThemeSwitcher,
  tags: ["ai-generated"],
  parameters: { layout: "centered" },
});

export const Italian = meta.story({ args: { locale: "it" } });

export const English = meta.story({
  args: { locale: "en" },
  async play({ canvas, userEvent }) {
    const select = canvas.getByRole("combobox");
    const original = (select as HTMLSelectElement).value;
    await userEvent.selectOptions(select, "midnight");
    await waitFor(() => expect(select.ownerDocument.documentElement).toHaveAttribute("data-theme", "midnight"));
    await userEvent.selectOptions(select, original);
  },
});
