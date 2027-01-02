import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { appOrigin } from "@/auth/client";
import { readPublicEvent } from "@/catalog/supabase-catalog";
import { publicEventPath, registrationPath } from "@/events/public-links.mts";
import { issueTrackingToken } from "@/events/tracking-token.mts";
import { getCatalogCopy, localizedCatalogPath, type CatalogLocale } from "@/i18n/catalog";
import { getCancellationCopy } from "@/i18n/event-cancellation";
import { ArcadeHeader, VsPoster } from "../../arcade-brand";
import { EventViewTracker } from "../../event-view-tracker";
import { ShareLink } from "./share-link";
import styles from "./event.module.css";

const getEvent = cache(readPublicEvent);

export async function eventMetadata(eventId: string, locale: CatalogLocale) {
  const copy = getCatalogCopy(locale);
  if (!z.uuid().safeParse(eventId).success) return { title: copy.eventNotFound };
  const event = await getEvent(eventId).catch(() => null);
  if (event?.status === "cancelled") {
    const cancellation = getCancellationCopy(locale);
    return { title: `${event.title} · ${cancellation.status}`, description: cancellation.notice, robots: { index: false } };
  }
  return event ? { title: `${event.title} · Bracketly`, description: event.description } : { title: copy.eventNotFound };
}

export async function PublicEventPage({ eventId, locale }: { eventId: string; locale: CatalogLocale }) {
  const copy = getCatalogCopy(locale);
  const regions = new Intl.DisplayNames(locale, { type: "region" });
  if (!z.uuid().safeParse(eventId).success) notFound();

  let event;
  try {
    event = await getEvent(eventId);
  } catch {
    return (
      <>
        <ArcadeHeader area="catalog" locale={locale} alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", publicEventPath(eventId))} />
        <main className={styles.page}>
          <Link className={styles.back} href={localizedCatalogPath(locale, "/")}><span aria-hidden="true">←</span> {copy.backToCatalog}</Link>
          <h1>{copy.eventNotFound}</h1>
          <p role="alert">{copy.eventUnavailable}</p>
          <a href={localizedCatalogPath(locale, publicEventPath(eventId))}>{copy.retry}</a>
        </main>
      </>
    );
  }
  if (!event) notFound();

  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "long", timeStyle: "short", timeZone: event.time_zone,
  }).format(new Date(event.starts_at));
  if (event.status === "cancelled") {
    return (
      <>
        <ArcadeHeader area="catalog" locale={locale} alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", publicEventPath(eventId))} />
        <main className={styles.page}>
          <Link className={styles.back} href={localizedCatalogPath(locale, "/")}>{copy.backToCatalog}</Link>
          <section className={styles.panel} aria-labelledby="cancelled-event-title">
            <h1 id="cancelled-event-title">{event.title}</h1>
            <p>{getCancellationCopy(locale).notice}</p>
            <p><time dateTime={event.starts_at}>{date}</time> · {event.time_zone}</p>
          </section>
        </main>
      </>
    );
  }

  const secret = process.env.SUPABASE_SECRET_KEY ? process.env.TRACKING_SECRET : undefined;
  const token = secret ? issueTrackingToken(event.id, secret) : undefined;
  const path = localizedCatalogPath(locale, publicEventPath(event.id));
  const origin = appOrigin();

  return (
    <>
      <ArcadeHeader area="catalog" locale={locale} alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", publicEventPath(eventId))} />
      <main className={styles.page}>
        <Link className={styles.back} href={localizedCatalogPath(locale, "/")} prefetch={false}><span aria-hidden="true">←</span> {copy.backToCatalog}</Link>
        <header className={styles.hero} data-event-id={event.id} data-view-token={token} data-view-source="direct">
          <VsPoster className={styles.poster} />
          <div className={styles.heading}>
            <p className={styles.game}>{event.games.name}</p>
            <h1>{event.title}</h1>
            <p className={styles.schedule}><time dateTime={event.starts_at}>{date}</time> · {event.time_zone}</p>
            <ShareLink labels={{ eventLink: copy.eventLink, copy: copy.copy, copied: copy.copied, copyFailed: copy.copyFailed }}
              href={origin ? new URL(path, origin).href : path} hint={copy.externalRegistration}>
              <a className={styles.register} href={registrationPath(event.id, "direct", token, locale)}
                referrerPolicy="no-referrer">{copy.register}<span aria-hidden="true">↗</span></a>
            </ShareLink>
          </div>
        </header>
        <section className={styles.panel} aria-labelledby="event-details">
          <h2 id="event-details">{copy.eventDetails}</h2>
          <dl className={styles.facts}>
            <div><dt>{copy.country}</dt><dd>{regions.of(event.country_code) ?? event.country_code}</dd></div>
            <div><dt>{copy.format}</dt><dd>{copy[event.format]}</dd></div>
            <div><dt>{copy.eventCapacity}</dt><dd>{copy.capacity(event.capacity)}</dd></div>
          </dl>
          <p className={styles.description}>{event.description}</p>
        </section>
      </main>
      {token && <EventViewTracker key={event.id} />}
    </>
  );
}
