import Link from "next/link";
import { requireOrganizer } from "@/auth/organizer";
import { authMessages } from "@/i18n/auth.mts";
import { eventCopy } from "@/i18n/events";
import { defaultLocale } from "@/i18n/messages.mts";
import { signOut } from "../login/actions";

export default async function Organizer({ searchParams }: PageProps<"/organizer">) {
  const { auth, organizerId } = await requireOrganizer();
  const [{ status }, events] = await Promise.all([
    searchParams,
    auth.from("events").select("id,title,starts_at,time_zone")
      .eq("organizer_id", organizerId).order("starts_at", { ascending: false }),
  ]);
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-6 py-20">
      <h1 className="font-display text-5xl font-bold">{authMessages.organizer}</h1>
      {status === "logout-failed" && <p role="alert">{authMessages.logoutFailed}</p>}
      {status === "published" && <p role="status">{eventCopy.published}</p>}
      {status === "saved" && <p role="status">{eventCopy.saved}</p>}
      <Link className="auth-button inline-flex items-center" href="/organizer/events/new">{eventCopy.create}</Link>
      <section aria-labelledby="own-events" className="space-y-3">
        <h2 id="own-events" className="font-display text-3xl font-bold">{eventCopy.list}</h2>
        {events.error ? <p role="alert">{eventCopy.loadError}</p> : !events.data.length ? <p>{eventCopy.empty}</p> : (
          <ul className="space-y-3">
            {events.data.map(({ id, title, starts_at, time_zone }) => (
              <li key={id} className="wrap-anywhere">
                <Link className="underline" href={`/organizer/events/${id}`}>{title}</Link>
                <time dateTime={starts_at} className="block text-muted-foreground">
                  {new Intl.DateTimeFormat(defaultLocale, {
                    dateStyle: "medium", timeStyle: "short", timeZone: time_zone,
                  }).format(new Date(starts_at))} · {time_zone}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
      <form action={signOut}>
        <button className="auth-button" type="submit">{authMessages.logout}</button>
      </form>
    </main>
  );
}
