import type { ComponentProps } from "react";
import { expect, fn } from "storybook/test";
import preview from "../../../.storybook/preview";
import { DashboardView } from "./dashboard-view";

const pendingEvent = {
  id: "00000000-0000-4000-8000-000000000101",
  title: "Milano Matchpoint",
  starts_at: "2030-05-04T17:00:00Z",
  time_zone: "Europe/Rome",
  views: 94,
  clicks: 20,
  declared_count: null,
  opens_on: "2030-05-05",
  report_open: true,
};

const reportedEvent = {
  ...pendingEvent,
  id: "00000000-0000-4000-8000-000000000102",
  title: "Paris Roundhouse",
  time_zone: "Europe/Paris",
  views: 40,
  clicks: 7,
  declared_count: 0,
};

const events = [pendingEvent, reportedEvent] satisfies ComponentProps<typeof DashboardView>["events"];

const meta = preview.meta({
  component: DashboardView,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    docs: {
      description: {
        component: "Synthetic organizer events demonstrate report availability, metrics, and localized links. Sign-out uses a local callback.",
      },
    },
  },
  args: {
    currentPage: 1,
    events: [],
    failed: false,
    hasNext: false,
    trackingUnavailable: false,
    signOut: fn<() => Promise<void>>(async () => {}),
  },
});

export const ItalianEmpty = meta.story({ args: { locale: "it" } });

export const EnglishEmpty = meta.story({
  args: { locale: "en" },
  async play({ args, canvas, userEvent }) {
    await expect(canvas.getByText("You haven’t published any events yet.")).toBeVisible();
    await expect(canvas.queryByRole("region", { name: "Promotion results" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }));
    await expect(args.signOut).toHaveBeenCalledTimes(1);
  },
});

export const ItalianPopulated = meta.story({
  args: { locale: "it", events },
  async play({ canvas }) {
    const settings = canvas.getByRole("link", { name: "Impostazioni account" });
    await expect(settings).toHaveAttribute("href", "/organizer/settings");
    await expect(settings.closest("header")).toContainElement(canvas.getByRole("button", { name: "Esci" }));
    await expect(canvas.getByRole("link", { name: "Compila report: Milano Matchpoint" })).toHaveAttribute(
      "href", `/organizer/events/${pendingEvent.id}/report`,
    );
    await expect(canvas.getByRole("link", { name: "Modifica report: Paris Roundhouse" })).toHaveAttribute(
      "href", `/organizer/events/${reportedEvent.id}/report`,
    );
    const summary = canvas.getByRole("region", { name: "Risultati promozione" });
    await expect(summary).toHaveTextContent("134");
    await expect(summary).toHaveTextContent("Report ricevuti: 1 su 2");
    await expect(summary.querySelector("dd")).toHaveTextContent(/^0$/);
  },
});

export const EnglishPopulated = meta.story({
  args: { locale: "en", events },
  async play({ canvas }) {
    const settings = canvas.getByRole("link", { name: "Account settings" });
    await expect(settings).toHaveAttribute("href", "/en/organizer/settings");
    await expect(settings.closest("header")).toContainElement(canvas.getByRole("button", { name: "Sign out" }));
    await expect(canvas.getByRole("link", { name: "Submit report: Milano Matchpoint" })).toHaveAttribute(
      "href", `/en/organizer/events/${pendingEvent.id}/report`,
    );
    const reportLink = canvas.getByRole("link", { name: "Edit report: Paris Roundhouse" });
    await expect(reportLink).toHaveAttribute(
      "href", `/en/organizer/events/${reportedEvent.id}/report`,
    );
    const declaredCount = reportLink.closest("article")?.querySelector("dl dd");
    await expect(declaredCount).toHaveTextContent(/^0$/);
    await expect(canvas.getByText("Awaiting report", { exact: true })).toBeVisible();
    const summary = canvas.getByRole("region", { name: "Promotion results" });
    await expect(summary).toHaveTextContent("Reports received: 1 of 2");
    await expect(summary.querySelector("dd")).toHaveTextContent(/^0$/);
  },
});

export const ItalianLoadFailed = meta.story({ args: { locale: "it", failed: true } });

export const EnglishLoadFailed = meta.story({
  args: { locale: "en", failed: true, currentPage: 2 },
  async play({ canvas }) {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Reload the page.");
    await expect(canvas.getByRole("link", { name: "Try again" })).toHaveAttribute("href", "/en/organizer?page=2");
  },
});

export const ItalianTrackingUnavailable = meta.story({ args: { locale: "it", events, trackingUnavailable: true } });

export const EnglishTrackingUnavailable = meta.story({ args: { locale: "en", events, trackingUnavailable: true } });

export const ItalianSummaryWithoutReports = meta.story({
  args: { locale: "it", events: [pendingEvent] },
  async play({ canvas }) {
    const summary = canvas.getByRole("region", { name: "Risultati promozione" });
    await expect(summary.querySelector("dd")).toHaveTextContent(/^Nessun report$/);
    await expect(summary).toHaveTextContent("Report ricevuti: 0 su 1");
  },
});

export const EnglishSummaryWithoutReports = meta.story({
  args: { locale: "en", events: [pendingEvent] },
  async play({ canvas }) {
    const summary = canvas.getByRole("region", { name: "Promotion results" });
    await expect(summary.querySelector("dd")).toHaveTextContent(/^No reports$/);
    await expect(summary).toHaveTextContent("Reports received: 0 of 1");
  },
});
