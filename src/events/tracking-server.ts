import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { captureProductEvents } from "./posthog";

type MetricKind = "view" | "click";
type AcceptedMetric = { event_id: string; src: string };
export type MetricSample = AcceptedMetric & { visitor_hash: string };
const acceptedMetrics = z.array(z.object({ event_id: z.uuid(), src: z.enum(["catalog", "direct"]) }));

export async function recordMetrics(kind: MetricKind, samples: MetricSample[]) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.warn("Event tracking unavailable: missing configuration.");
    return;
  }
  if (!samples.length) return;

  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(2500) }),
    },
  });
  const { data, error } = await db.rpc("record_event_metrics", {
    metric_kind: kind, samples,
  });
  if (error) {
    console.warn("Event tracking write failed.", kind, error.code);
    return;
  }

  const accepted = acceptedMetrics.safeParse(data);
  if (!accepted.success) {
    console.warn("Event tracking response malformed.", kind);
    return;
  }
  await captureProductEvents(accepted.data.map(({ event_id, src }) => ({
    event: kind === "view" ? "event_viewed" : "registration_link_clicked",
    properties: { event_id, src },
  })));
}
