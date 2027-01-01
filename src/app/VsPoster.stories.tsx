import preview from "../../.storybook/preview";
import { VsPoster } from "./arcade-brand";

const meta = preview.meta({
  component: VsPoster,
  tags: ["ai-generated"],
  render: () => <div style={{ maxWidth: 520, margin: "auto" }}><VsPoster /></div>,
});

export const Matchup = meta.story({});
