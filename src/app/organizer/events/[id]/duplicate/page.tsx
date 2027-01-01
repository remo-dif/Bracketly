import { dashboardPage } from "@/events/report.mts";
import { Editor } from "../../editor";

export default async function DuplicateEventPage({ params, searchParams }: PageProps<"/organizer/events/[id]/duplicate">) {
  const [{ id }, { page }] = await Promise.all([params, searchParams]);
  return <Editor sourceId={id} returnPage={dashboardPage(page)} />;
}
