import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { redirect } from "next/navigation";
import { serverAuth } from "./server";

export async function requireOrganizer() {
  const locale = await requestLocale();
  const auth = await serverAuth();
  if (!auth) redirect(localizedCatalogPath(locale, "/login"));

  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) redirect(localizedCatalogPath(locale, "/login"));

  const { data: organizer } = await auth.from("organizers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!organizer) redirect(localizedCatalogPath(locale, "/login?status=failed"));

  return { auth, locale, organizerId: organizer.id as string };
}
