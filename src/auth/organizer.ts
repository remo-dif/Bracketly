import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { isExpiredSession } from "./session";
import { redirect } from "next/navigation";
import { serverAuth } from "./server";

export async function requireOrganizerSession() {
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
  return { auth, locale, userId: user.id };
}

type OrganizerSession = Awaited<ReturnType<typeof requireOrganizerSession>>;

export async function requireOrganizerProfile({ auth, locale, userId }: OrganizerSession) {
  const { data: organizer, error } = await auth.from("organizers")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) redirect(localizedCatalogPath(locale, "/login?status=organizer-unavailable"));
  if (!organizer) redirect(localizedCatalogPath(locale, "/login?status=organizer-missing"));
  return organizer.id as string;
}

export async function requireOrganizer() {
  const session = await requireOrganizerSession();
  const organizerId = await requireOrganizerProfile(session);
  return { auth: session.auth, locale: session.locale, organizerId };
}
