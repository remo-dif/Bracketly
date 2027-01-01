import { requireOrganizerProfile, requireOrganizerSession } from "@/auth/organizer";
import { dashboardMaxPage, dashboardPage, dashboardPageSize, dashboardRows } from "@/events/report.mts";
import { signOut } from "../login/actions";
import { DashboardView } from "./dashboard-view";

export default async function Organizer({ searchParams }: PageProps<"/organizer">) {
  const session = await requireOrganizerSession();
  const { auth, locale } = session;
  const trackingUnavailable = !process.env.SUPABASE_SECRET_KEY || !process.env.TRACKING_SECRET;
  const { status, page } = await searchParams;
  const currentPage = dashboardPage(page);
  const result = await auth.rpc("organizer_dashboard", { page_offset: (currentPage - 1) * dashboardPageSize });
  const parsed = dashboardRows.safeParse(result.data);
  // Owned rows prove membership. An empty page may also mean the profile is missing.
  if (!result.error && parsed.success && parsed.data.length === 0) {
    await requireOrganizerProfile(session);
  }
  const events = parsed.success ? parsed.data.slice(0, dashboardPageSize) : [];
  const hasNext = parsed.success && parsed.data.length > dashboardPageSize && currentPage < dashboardMaxPage;
  return <DashboardView locale={locale} status={status} currentPage={currentPage} events={events}
    failed={Boolean(result.error) || !parsed.success} hasNext={hasNext}
    trackingUnavailable={trackingUnavailable} signOut={signOut} />;
}
