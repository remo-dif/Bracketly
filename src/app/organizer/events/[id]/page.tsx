import { Editor } from "../editor";

export default async function EditEventPage({ params }: PageProps<"/organizer/events/[id]">) {
  const { id } = await params;
  return <Editor id={id} />;
}
