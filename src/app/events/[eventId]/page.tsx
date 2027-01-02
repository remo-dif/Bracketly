import { PublicEventPage, eventMetadata } from "@/app/events/[eventId]/public-event-page";

type Props = PageProps<"/events/[eventId]">;

export async function generateMetadata({ params }: Props) {
  return eventMetadata((await params).eventId, "it");
}

export default async function Page({ params }: Props) {
  return <PublicEventPage eventId={(await params).eventId} locale="it" />;
}
