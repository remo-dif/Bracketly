import { randomUUID } from "node:crypto";

type Capture = {
  event: "event_viewed" | "registration_link_clicked" | "registration_report_submitted" | "second_event_published";
  properties: { event_id: string; src?: string; declared_count?: number };
};

export async function captureProductEvents(events: Capture[]) {
  const projectKey = process.env.POSTHOG_PROJECT_KEY;
  const region = process.env.POSTHOG_REGION;
  if (!projectKey || (region !== "eu" && region !== "us") || !events.length) return;

  try {
    const response = await fetch(`https://${region}.i.posthog.com/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(2000),
      body: JSON.stringify({
        api_key: projectKey,
        batch: events.map(({ event, properties }) => ({
          event,
          properties: { ...properties, distinct_id: randomUUID(), $process_person_profile: false, $geoip_disable: true },
        })),
      }),
    });
    if (!response.ok) console.warn("PostHog event capture failed.", response.status);
  } catch {
    console.warn("PostHog event capture unavailable.");
  }
}
