import { useId } from "react";
import Link from "next/link";
import { getAuthMessages } from "@/i18n/auth.mts";
import { getCatalogCopy, localizedCatalogPath, type CatalogLocale } from "@/i18n/catalog";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { languageSwitchHref } from "@/i18n/routing";
import styles from "./arcade-brand.module.css";

export function ArcadeHeader({ area, locale = "it", alternateHref, showTheme = true }: {
  area: "catalog" | "login" | "organizer" | "landing";
  locale?: CatalogLocale;
  alternateHref?: string;
  showTheme?: boolean;
}) {
  const authMessages = getAuthMessages(locale);
  const catalogCopy = getCatalogCopy(locale);
  const home = localizedCatalogPath(locale, "/");
  const accountHref = area === "login" ? "/login" : "/organizer";
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} href={area === "landing" ? localizedCatalogPath(locale, "/welcome") : home} prefetch={false}>
          <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none">
            <path fill="var(--primary)" d="M1 1h30v30H1z" />
            <path fill="var(--accent-contrast)" d="M8 7h6v5H8zm0 13h6v5H8zm11-6h6v5h-6z" />
            <path stroke="var(--accent-contrast)" strokeWidth="2" d="M14 9.5h2.5v13H14m2.5-6H19" />
          </svg>
          <span>Bracketly<span className={styles.dot} aria-hidden="true">.</span></span>
        </Link>
        <nav className={styles.nav} aria-label={catalogCopy.navigation}>
          <Link href={home} prefetch={false} aria-current={area === "catalog" ? "page" : undefined}>{catalogCopy.navTournaments}</Link>
          <Link href={localizedCatalogPath(locale, accountHref)} prefetch={false} aria-current={area === "organizer" || area === "login" ? "page" : undefined}>
            {authMessages.organizer}
          </Link>
          {alternateHref && <LanguagePicker locale={locale} alternateHref={alternateHref} />}
        </nav>
        {showTheme && <ThemeSwitcher locale={locale} />}
      </div>
    </header>
  );
}

function LanguagePicker({ locale, alternateHref }: { locale: CatalogLocale; alternateHref: string }) {
  const languageLabel = locale === "it" ? "Lingua" : "Language";
  const languageCode = locale.toUpperCase();

  return (
    <details className={styles.language}>
      <summary className={styles.languageTrigger} aria-label={`${languageCode} ${languageLabel}`}>
        <span>{languageCode}</span>
        <span className={styles.languageChevron} aria-hidden="true" />
      </summary>
      <div className={styles.languagePanel}>
        <p className={styles.languageTitle}>{languageLabel}</p>
        <ul className={styles.languageOptions} role="list">
          {(["it", "en"] as const).map((option) => {
            const name = option === "it" ? "Italiano" : "English";
            const badge = <span className={styles.languageCode} aria-hidden="true">{option.toUpperCase()}</span>;
            return (
              <li key={option}>
                {option === locale ? (
                  <span className={styles.languageCurrent} lang={option} aria-current="true">
                    {badge}{name}<span className={styles.languageCheck} aria-hidden="true">✓</span>
                  </span>
                ) : (
                  <a href={languageSwitchHref(option, alternateHref)} hrefLang={option} lang={option}>{badge}{name}</a>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}

// The decorative poster comes from the user's Figma Make export.
export function VsPoster({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" focusable="false" className={className} viewBox="0 0 520 295" fill="none">
      <defs>
        <pattern id={`${id}-grid`} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0v24" stroke="var(--border-subtle)" strokeOpacity=".42" />
        </pattern>
        <pattern id={`${id}-dots`} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".9" fill="var(--surface-base)" opacity=".46" />
        </pattern>
        <linearGradient id={`${id}-fade`}>
          <stop stopColor="var(--surface-base)" stopOpacity="0" />
          <stop offset=".36" stopColor="var(--surface-base)" stopOpacity="1" />
        </linearGradient>
        <mask id={`${id}-mask`}>
          <path d="M0 0h520v295H0z" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}-mask)`}><path d="M0 0h520v295H0z" fill={`url(#${id}-grid)`} /></g>
      <path d="M258 34h214L331 250H117z" fill="var(--primary)" />
      <path d="M258 34h214L331 250H117z" fill={`url(#${id}-dots)`} />
      <path d="M252 27h234L337 257H103z" stroke="var(--primary)" />
      <path d="m468 69-93 142m105-130-93 142M228 37l-73 111m-9 15-12 18m-9 15-12 18" stroke="var(--primary)" strokeWidth="2" />
      <text x="188" y="205" transform="skewX(-12)" fill="var(--accent-contrast)" fontSize="183" fontWeight="900"
        letterSpacing="-4" fontFamily="Barlow Condensed, Impact, sans-serif">VS</text>
      <path d="m152 206 274-105 4 11-274 105z" fill="var(--primary)" />
      <path d="m152 206 274-105 4 11-274 105z" fill={`url(#${id}-dots)`} />
      <path d="M179 54h18m-9-9v18m215 183h18m-9-9v18M91 239h14m-7-7v14" stroke="var(--primary)" />
      <path d="M437 262h44m-36 5h36m-29 5h29M198 18h37" stroke="var(--primary)" strokeOpacity=".66" />
    </svg>
  );
}
