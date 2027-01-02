import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { pageSize, type CatalogFilters } from "./filters.mts";

export type CatalogGame = { id: string; slug: string; name: string };
export type CatalogEvent = {
  id: string;
  title: string;
  game_id: string;
  starts_at: string;
  time_zone: string;
  country_code: string;
  format: "online" | "in_person";
  capacity: number;
  description: string;
};

function publicCatalogClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Missing catalog configuration.");

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(6000) }),
    },
  });
}

export async function readRegistrationDestination(id: string) {
  const { data, error } = await publicCatalogClient().from("events")
    .select("registration_url").eq("id", id).is("cancelled_at", null).maybeSingle();
  if (error) throw new Error("Registration lookup failed.");
  if (!data || !/^https:\/\/[^\s\\]+$/i.test(data.registration_url)) return null;

  try {
    const url = new URL(data.registration_url);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export const readCatalogGames = unstable_cache(async () => {
  const { data, error } = await publicCatalogClient().from("games")
    .select("id,slug,name").order("sort_order").order("name").returns<CatalogGame[]>();
  if (error) throw new Error("Catalog games query failed.");
  return data;
}, ["catalog-games"], { revalidate: 300, tags: ["catalog-games"] });

export async function readCatalog(filters: CatalogFilters) {
  const db = publicCatalogClient();
  const offset = (filters.page - 1) * pageSize;
  let query = db.from("events")
    .select("id,title,game_id,starts_at,time_zone,country_code,format,capacity,description,games!inner(slug,name)")
    .is("cancelled_at", null)
    .order("starts_at", { ascending: true })
    .order("id", { ascending: true })
    .range(offset, offset + pageSize);
  if (filters.game) query = query.eq("games.slug", filters.game);
  if (filters.country) query = query.eq("country_code", filters.country);
  if (filters.format) query = query.eq("format", filters.format);
  if (filters.date) query = query.eq("local_date", filters.date);

  const events = await query.returns<(CatalogEvent & { games: { slug: string; name: string } })[]>();
  if (events.error) throw new Error("Catalog query failed.");
  return { events: events.data.slice(0, pageSize), hasNext: events.data.length > pageSize };
}

export async function readPublicEvent(id: string) {
  const db = publicCatalogClient();
  const { data, error } = await db.from("events")
    .select("id,title,game_id,starts_at,time_zone,country_code,format,capacity,description,games!inner(name)")
    .eq("id", id).is("cancelled_at", null).maybeSingle().overrideTypes<(CatalogEvent & { games: { name: string } }) | null, { merge: false }>();
  if (error) throw new Error("Event lookup failed.");
  if (data) return { ...data, status: "active" } as const;

  const notice = await db.rpc("cancelled_event_notice", { target_event: id }).maybeSingle()
    .overrideTypes<Pick<CatalogEvent, "id" | "title" | "starts_at" | "time_zone"> | null, { merge: false }>();
  if (notice.error) throw new Error("Event notice lookup failed.");
  return notice.data ? { ...notice.data, status: "cancelled" } as const : null;
}
