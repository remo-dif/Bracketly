import type { Metadata } from "next";
import { getLandingCopy } from "@/i18n/landing";
import { localizedCatalogPath, type CatalogLocale } from "@/i18n/routing";
import { ArcadeHeader, VsPoster } from "../arcade-brand";
import styles from "./landing.module.css";

export function landingMetadata(locale: CatalogLocale): Metadata {
  const { title, description } = getLandingCopy(locale);
  return { title: `${title} · Bracketly`, description };
}

export function LandingPage({ locale }: { locale: CatalogLocale }) {
  const copy = getLandingCopy(locale);
  const alternate = locale === "it" ? "en" : "it";
  return (
    <>
      <a className={styles.skipLink} href="#landing-content">{copy.skip}</a>
      <ArcadeHeader area="landing" locale={locale} alternateHref={localizedCatalogPath(alternate, "/welcome")} />
      <main className={styles.main} id="landing-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="landing-title">
          <div className={styles.intro}>
            <p className={styles.kicker}>{copy.kicker}</p>
            <h1 id="landing-title">{copy.lead} <em>{copy.accent}</em></h1>
            <p className={styles.description}>{copy.description}</p>
            <div className={styles.actions}>
              <a className={styles.primary} href={localizedCatalogPath(locale, "/")}>
                {copy.browse}<span aria-hidden="true">→</span>
              </a>
              <a className={styles.secondary} href={localizedCatalogPath(locale, "/organizer")}>{copy.organize}</a>
            </div>
          </div>
          <div className={styles.art} aria-hidden="true"><VsPoster className={styles.poster} /></div>
        </section>
        <div className={styles.audiences}>
          <section aria-labelledby="for-players">
            <p className={styles.kicker}>{copy.players}</p>
            <h2 id="for-players">{copy.playerTitle}</h2>
            <p>{copy.playerDetails}</p>
          </section>
          <section aria-labelledby="for-organizers">
            <p className={styles.kicker}>{copy.organizers}</p>
            <h2 id="for-organizers">{copy.organizerTitle}</h2>
            <p>{copy.organizerDetails}</p>
          </section>
        </div>
      </main>
    </>
  );
}
