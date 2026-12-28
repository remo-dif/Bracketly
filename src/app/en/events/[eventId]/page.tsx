import { PublicEventPage, eventMetadata } from "@/app/events/[eventId]/public-event-page";

type Props = PageProps<"/en/events/[eventId]">;

export async function generateMetadata({ params }: Props) {
  return eventMetadata((await params).eventId, "en");
}

export default async function Page({ params }: Props) {
  return <PublicEventPage eventId={(await params).eventId} locale="en" />;
}
