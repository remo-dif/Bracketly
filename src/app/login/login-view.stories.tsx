import { expect, fn, mocked } from "storybook/test";
import preview from "../../../.storybook/preview";
import { LoginView } from "./login-view";

const meta = preview.meta({
  component: LoginView,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    docs: {
      description: {
        component: "The sign-in screen accepts an injected action. These stories use a local callback and exercise the visible login states without starting Discord OAuth.",
      },
    },
  },
  args: { signInWithDiscord: fn<() => Promise<void>>(async () => {}) },
});

export const Italian = meta.story({
  args: { locale: "it" },
  async play({ args, canvas, userEvent }) {
    const action = Promise.withResolvers<void>();
    mocked(args.signInWithDiscord).mockImplementationOnce(() => action.promise);
    try {
      await expect(canvas.getByText("Area account", { exact: true })).toBeVisible();
      await userEvent.click(canvas.getByRole("button", { name: "Accedi con Discord" }));
      await expect(await canvas.findByRole("button", { name: "Accesso in corso…" })).toBeDisabled();
      await expect(args.signInWithDiscord).toHaveBeenCalledTimes(1);
    } finally {
      action.resolve();
    }
    await expect(await canvas.findByRole("button", { name: "Accedi con Discord" })).toBeEnabled();
  },
});

export const English = meta.story({
  args: { locale: "en" },
  async play({ args, canvas, userEvent }) {
    await expect(canvas.getByText("Account area", { exact: true })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sign in with Discord" }));
    await expect(args.signInWithDiscord).toHaveBeenCalledTimes(1);
  },
});

export const ItalianInterrupted = meta.story({ args: { locale: "it", status: "failed" } });

export const EnglishInterrupted = meta.story({ args: { locale: "en", status: "failed" } });

export const ItalianSessionExpired = meta.story({
  args: { locale: "it", status: "session-expired" },
  async play({ canvas }) {
    await expect(canvas.getByRole("alert")).toHaveTextContent("La sessione è scaduta.");
    await expect(canvas.getByRole("button", { name: "Accedi con Discord" })).toHaveAttribute("aria-describedby", "login-error");
  },
});

export const EnglishSessionExpired = meta.story({ args: { locale: "en", status: "session-expired" } });

export const ItalianOrganizerUnavailable = meta.story({ args: { locale: "it", status: "organizer-unavailable" } });

export const EnglishOrganizerUnavailable = meta.story({
  args: { locale: "en", status: "organizer-unavailable" },
  async play({ args, canvas }) {
    await expect(canvas.getByRole("link", { name: "Try again" })).toHaveAttribute("href", "/en/organizer");
    await expect(canvas.queryByRole("button", { name: "Sign in with Discord" })).not.toBeInTheDocument();
    await expect(args.signInWithDiscord).not.toHaveBeenCalled();
  },
});

export const ItalianSignInUnavailable = meta.story({ args: { locale: "it", status: "unavailable" } });

export const EnglishSignInUnavailable = meta.story({ args: { locale: "en", status: "unavailable" } });

export const ItalianOrganizerMissing = meta.story({ args: { locale: "it", status: "organizer-missing" } });

export const EnglishOrganizerMissing = meta.story({ args: { locale: "en", status: "organizer-missing" } });
