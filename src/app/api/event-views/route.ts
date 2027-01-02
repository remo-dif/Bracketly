import { after } from "next/server";
import { z } from "zod";
import { appOrigin } from "@/auth/client";
import { metricSample, trackingHash } from "@/events/tracking-token.mts";
import { recordMetrics } from "@/events/tracking-server";

const batch = z.array(metricSample).min(1).max(24);
const maxBytes = 8192;

async function boundedBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode()) as unknown;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const origin = appOrigin();
  if (!origin || request.headers.get("origin") !== origin) return new Response(null, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  const secret = process.env.TRACKING_SECRET;
  if (!secret) return new Response(null, { status: 204 });

  const parsed = batch.safeParse(await boundedBody(request));
  if (!parsed.success) return new Response(null, { status: 400 });
  const samples = parsed.data.flatMap(({ eventId, token, source }) => {
    const visitorHash = trackingHash(eventId, token, secret);
    return visitorHash ? [{ event_id: eventId, visitor_hash: visitorHash, src: source ?? "catalog" }] : [];
  });
  if (samples.length) {
    after(() => recordMetrics("view", samples).catch(() =>
      console.warn("View tracking write unavailable.")));
  }
  return new Response(null, { status: 204 });
}
