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
      <a className={styles["landing-skip"]} href="#landing-content">{copy.skip}</a>
      <ArcadeHeader area="landing" locale={locale} alternateHref={localizedCatalogPath(alternate, "/welcome")} />
      <main className={styles.landing} id="landing-content" tabIndex={-1}>
        <section className={styles["landing__hero"]} aria-labelledby="landing-title">
          <div className={styles["landing__intro"]}>
            <p className={`${styles["landing__kicker"]} ${styles["landing__kicker--hero"]}`}>{copy.kicker}</p>
            <h1 className={styles["landing__title"]} id="landing-title">
              {copy.lead} <em className={styles["landing__title-accent"]}>{copy.accent}</em>
            </h1>
            <p className={styles["landing__description"]}>{copy.description}</p>
            <div className={styles["landing__actions"]}>
              <a className={`${styles["landing__cta"]} ${styles["landing__cta--primary"]}`} href={localizedCatalogPath(locale, "/")}>
                {copy.browse}<span aria-hidden="true">→</span>
              </a>
              <a className={`${styles["landing__cta"]} ${styles["landing__cta--secondary"]}`} href={localizedCatalogPath(locale, "/organizer")}>{copy.organize}</a>
            </div>
          </div>
          <div className={styles["landing__art"]} aria-hidden="true">
            <div className={styles["landing__frame"]}>
              <VsPoster className={styles["landing__poster"]} />
            </div>
          </div>
        </section>
        <div className={styles["landing__audiences"]}>
          <section className={styles["landing__audience"]} aria-labelledby="for-players">
            <p className={styles["landing__kicker"]}>{copy.players}</p>
            <h2 className={styles["landing__audience-title"]} id="for-players">{copy.playerTitle}</h2>
            <p className={styles["landing__audience-description"]}>{copy.playerDetails}</p>
          </section>
          <section className={styles["landing__audience"]} aria-labelledby="for-organizers">
            <p className={styles["landing__kicker"]}>{copy.organizers}</p>
            <h2 className={styles["landing__audience-title"]} id="for-organizers">{copy.organizerTitle}</h2>
            <p className={styles["landing__audience-description"]}>{copy.organizerDetails}</p>
          </section>
        </div>
      </main>
    </>
  );
}
