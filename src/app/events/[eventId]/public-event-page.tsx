import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { appOrigin } from "@/auth/client";
import { readPublicEvent } from "@/catalog/supabase-catalog";
import { publicEventPath, registrationPath } from "@/events/public-links.mts";
import { issueTrackingToken } from "@/events/tracking-token.mts";
import { getCatalogCopy, localizedCatalogPath, type CatalogLocale } from "@/i18n/catalog";
import { ArcadeHeader, VsPoster } from "../../arcade-brand";
import { CatalogViewTracker } from "../../catalog-view-tracker";
import { ShareLink } from "./share-link";
import styles from "./event.module.css";

const getEvent = cache(readPublicEvent);

export async function eventMetadata(eventId: string, locale: CatalogLocale) {
  const copy = getCatalogCopy(locale);
  if (!z.uuid().safeParse(eventId).success) return { title: copy.eventNotFound };
  const event = await getEvent(eventId).catch(() => null);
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
          <Link className={styles.back} href={localizedCatalogPath(locale, "/")}>{copy.backToCatalog}</Link>
          <h1>{copy.eventNotFound}</h1>
          <p role="alert">{copy.eventUnavailable}</p>
          <a href={localizedCatalogPath(locale, publicEventPath(eventId))}>{copy.retry}</a>
        </main>
      </>
    );
  }
  if (!event) notFound();

  const secret = process.env.SUPABASE_SECRET_KEY ? process.env.TRACKING_SECRET : undefined;
  const token = secret ? issueTrackingToken(event.id, secret) : undefined;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "long", timeStyle: "short", timeZone: event.time_zone,
  }).format(new Date(event.starts_at));
  const path = localizedCatalogPath(locale, publicEventPath(event.id));
  const origin = appOrigin();

  return (
    <>
      <ArcadeHeader area="catalog" locale={locale} alternateHref={localizedCatalogPath(locale === "it" ? "en" : "it", publicEventPath(eventId))} />
      <main className={styles.page}>
        <Link className={styles.back} href={localizedCatalogPath(locale, "/")} prefetch={false}>{copy.backToCatalog}</Link>
        <header className={styles.hero} data-event-id={event.id} data-view-token={token} data-view-source="direct">
          <div className={styles.heading}>
            <p className={styles.game}>{event.games.name}</p>
            <h1>{event.title}</h1>
            <p className={styles.schedule}><time dateTime={event.starts_at}>{date}</time> · {event.time_zone}</p>
          </div>
          <VsPoster className={styles.poster} />
        </header>
        <div className={styles.content}>
          <section className={styles.panel} aria-labelledby="event-details">
            <h2 id="event-details">{copy.eventDetails}</h2>
            <dl className={styles.facts}>
              <div><dt>{copy.format}</dt><dd>{copy[event.format]}</dd></div>
              <div><dt>{copy.country}</dt><dd>{regions.of(event.country_code) ?? event.country_code}</dd></div>
              <div><dt>{copy.eventCapacity}</dt><dd>{copy.capacity(event.capacity)}</dd></div>
            </dl>
            <p className={styles.description}>{event.description}</p>
          </section>
          <aside className={styles.panel} aria-labelledby="join-event">
            <h2 id="join-event">{copy.join}</h2>
            <p>{copy.externalRegistration}</p>
            <a className={styles.register} href={registrationPath(event.id, "direct", token, locale)}
              referrerPolicy="no-referrer">{copy.register}<span aria-hidden="true">↗</span></a>
            <ShareLink labels={{ eventLink: copy.eventLink, copy: copy.copy, copied: copy.copied, copyFailed: copy.copyFailed }} href={origin ? new URL(path, origin).href : path} />
          </aside>
        </div>
      </main>
      {token && <CatalogViewTracker key={event.id} />}
    </>
  );
}
