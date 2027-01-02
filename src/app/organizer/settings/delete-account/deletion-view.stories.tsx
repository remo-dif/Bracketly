import { expect, fn, mocked } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { DeletionView } from "./deletion-view";

const meta = preview.meta({
  component: DeletionView,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    docs: {
      description: {
        component: "The account deletion form uses simulated actions in Storybook. The app supplies the actual Discord verification and deletion actions.",
      },
    },
  },
  args: {
    impact: { events: 3, reports: 1 },
    verified: false,
    deleteAccount: fn<(data: FormData) => Promise<void>>(async () => {}),
    reauthenticateForDeletion: fn<() => Promise<void>>(async () => {}),
  },
});

export const ItalianVerificationRequired = meta.story({
  args: { locale: "it" },
  async play({ args, canvas, userEvent }) {
    await expect(canvas.getByRole("checkbox")).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Cancella definitivamente" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Verifica con Discord" }));
    await expect(args.reauthenticateForDeletion).toHaveBeenCalledTimes(1);
    await expect(args.deleteAccount).not.toHaveBeenCalled();
  },
});

export const EnglishVerificationRequired = meta.story({
  args: { locale: "en" },
  async play({ args, canvas, userEvent }) {
    await expect(canvas.getByRole("checkbox")).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Permanently delete account" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Verify with Discord" }));
    await expect(args.reauthenticateForDeletion).toHaveBeenCalledTimes(1);
    await expect(args.deleteAccount).not.toHaveBeenCalled();
  },
});

export const ItalianConfirmation = meta.story({
  args: { locale: "it", verified: true },
  async play({ args, canvas, userEvent }) {
    const confirmation = canvas.getByRole("checkbox");
    const submit = canvas.getByRole("button", { name: "Cancella definitivamente" });
    await expect(confirmation).toBeRequired();
    await expect(submit).toBeDisabled();
    await expect(args.deleteAccount).not.toHaveBeenCalled();
    await userEvent.click(confirmation);
    await userEvent.click(submit);
    await expect(args.deleteAccount).toHaveBeenCalledTimes(1);
    await expect(mocked(args.deleteAccount).mock.calls[0]?.[0].get("confirm")).toBe("yes");
  },
});

export const EnglishConfirmation = meta.story({
  args: { locale: "en", verified: true },
  async play({ args, canvas, userEvent }) {
    const action = Promise.withResolvers<void>();
    mocked(args.deleteAccount).mockImplementationOnce(() => action.promise);
    try {
      await userEvent.click(canvas.getByRole("checkbox"));
      await userEvent.click(canvas.getByRole("button", { name: "Permanently delete account" }));
      const pending = await canvas.findByRole("button", { name: "Deleting account…" });
      await expect(pending).toBeDisabled();
      await expect(pending).toHaveAttribute("aria-busy", "true");
      await expect(args.deleteAccount).toHaveBeenCalledTimes(1);
    } finally {
      action.resolve();
    }
    await expect(await canvas.findByRole("button", { name: "Permanently delete account" })).toBeEnabled();
  },
});

export const ItalianDeletionFailed = meta.story({
  args: { locale: "it", verified: true, status: "delete-failed" },
  async play({ canvas }) {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Non è stato possibile confermare la cancellazione.");
    await expect(canvas.getByRole("checkbox")).not.toBeChecked();
  },
});

export const EnglishDeletionFailed = meta.story({
  args: { locale: "en", verified: true, status: "delete-failed" },
});

export const ItalianVerificationFailed = meta.story({
  args: { locale: "it", status: "reauth-failed" },
});

export const EnglishVerificationFailed = meta.story({
  args: { locale: "en", status: "reauth-failed" },
});

export const ItalianConfirmationRequired = meta.story({
  args: { locale: "it", status: "confirmation-required" },
});

export const EnglishConfirmationRequired = meta.story({
  args: { locale: "en", status: "confirmation-required" },
});

export const ItalianUnavailable = meta.story({
  args: { locale: "it", impact: null },
  async play({ args, canvas }) {
    await expect(canvas.queryByRole("button", { name: "Verifica con Discord" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Cancella definitivamente" })).toBeDisabled();
    await expect(args.reauthenticateForDeletion).not.toHaveBeenCalled();
    await expect(args.deleteAccount).not.toHaveBeenCalled();
  },
});

export const EnglishUnavailable = meta.story({
  args: { locale: "en", impact: null },
});
