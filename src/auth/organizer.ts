import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { isExpiredSession } from "./session";
import { redirect } from "next/navigation";
import { serverAuth } from "./server";

export async function requireOrganizer() {
  const locale = await requestLocale();
  const auth = await serverAuth();
  const login = localizedCatalogPath(locale, "/login");
  const unavailable = `${login}?status=organizer-unavailable`;
  if (!auth) redirect(unavailable);

  const { data: { user }, error } = await auth.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) {
    redirect(isExpiredSession(error) ? `${login}?status=session-expired` : unavailable);
  }
  if (!user) redirect(login);

  const { data: organizer, error: organizerError } = await auth.from("organizers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (organizerError) redirect(unavailable);
  if (!organizer) redirect(localizedCatalogPath(locale, "/login?status=failed"));

  return { auth, locale, organizerId: organizer.id as string };
}
