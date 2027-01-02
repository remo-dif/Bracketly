import { deletionConfigured, deletionProof } from "@/auth/account-deletion";
import { requireOrganizerSession } from "@/auth/organizer";
import { deleteAccount, reauthenticateForDeletion } from "./actions";
import { DeletionView } from "./deletion-view";

export default async function Account({ searchParams }: PageProps<"/organizer/settings/delete-account">) {
  const { auth, locale, userId } = await requireOrganizerSession();
  const [{ status }, proof, organizer, reports] = await Promise.all([
    searchParams,
    deletionProof("confirmed"),
    auth.from("organizers").select("id").eq("user_id", userId).maybeSingle(),
    auth.from("registration_reports").select("id", { count: "exact", head: true }).eq("reported_by", userId),
  ]);
  const events = organizer.data
    ? await auth.from("events").select("id", { count: "exact", head: true }).eq("organizer_id", organizer.data.id)
    : { count: 0, error: null };
  const enabled = deletionConfigured() && !organizer.error && !events.error && !reports.error &&
    events.count !== null && reports.count !== null;
  return <DeletionView locale={locale} status={status} verified={proof === userId}
    impact={enabled ? { events: events.count!, reports: reports.count! } : null}
    deleteAccount={deleteAccount} reauthenticateForDeletion={reauthenticateForDeletion} />;
}
