import { after } from "next/server";
import { z } from "zod";
import { readRegistrationDestination } from "@/catalog/supabase-catalog";
import { normalizeSource, trackingHash } from "@/events/tracking-token.mts";
import { recordMetrics } from "@/events/tracking-server";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function HEAD() {
  return new Response(null, { status: 204, headers });
}

export async function GET(request: Request, { params }: RouteContext<"/go/[eventId]">) {
  const { eventId } = await params;
  if (!z.uuid().safeParse(eventId).success) return new Response(null, { status: 404, headers });

  const query = new URL(request.url).searchParams;
  const english = query.get("lang") === "en";
  const localizedHeaders = { ...headers, "Content-Language": english ? "en" : "it" };

  let destination: URL | null;
  try {
    destination = await readRegistrationDestination(eventId);
  } catch {
    return new Response(english ? "The service is temporarily unavailable." : "Servizio temporaneamente non disponibile.",
      { status: 503, headers: localizedHeaders });
  }
  if (!destination) return new Response(english ? "Registration unavailable." : "Iscrizione non disponibile.",
    { status: 404, headers: localizedHeaders });

  const purpose = `${request.headers.get("sec-purpose") ?? ""} ${request.headers.get("purpose") ?? ""}`;
  const secret = process.env.TRACKING_SECRET;
  if (secret && !/prefetch|prerender/i.test(purpose)) {
    const visitorHash = trackingHash(eventId, query.get("t") ?? "", secret);
    if (visitorHash) {
      const sample = { event_id: eventId, visitor_hash: visitorHash, src: normalizeSource(query.get("src")) };
      after(() => recordMetrics("click", [sample]).catch(() =>
        console.warn("Click tracking write unavailable.")));
    }
  }

  return new Response(null, { status: 303, headers: { ...headers, Location: destination.href } });
}
