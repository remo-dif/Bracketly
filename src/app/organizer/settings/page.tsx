import { requireOrganizerSession } from "@/auth/organizer";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { getDeletionCopy } from "@/i18n/account-deletion";
import { deleteAccountPath, languageSwitchHref, localizedCatalogPath, settingsPath } from "@/i18n/routing";
import { getSettingsCopy } from "@/i18n/settings";
import styles from "./settings.module.css";

const languages = { it: "Italiano", en: "English" } as const;

export default async function Settings() {
  const { locale } = await requireOrganizerSession();
  const copy = getSettingsCopy(locale);
  const alternate = locale === "it" ? "en" : "it";

  return (
    <main className={styles.settings}>
      <a className={styles.settings__back} href={localizedCatalogPath(locale, "/organizer")}>{copy.back}</a>
      <h1 className={styles.settings__title}>{copy.title}</h1>
      <section className={styles.settings__panel} aria-labelledby="settings-preferences">
        <h2 id="settings-preferences">{copy.preferences}</h2>
        <p>{copy.local}</p>
        <div className={styles.settings__row}>
          <div className={styles.settings__language} role="group" aria-labelledby="settings-language">
            <span id="settings-language">{copy.language}</span>
            <div className={styles.settings__options}>
              <span className={styles.settings__current} lang={locale} aria-current="true">{languages[locale]}</span>
              <a href={languageSwitchHref(alternate, settingsPath)} hrefLang={alternate} lang={alternate}>{languages[alternate]}</a>
            </div>
          </div>
          <ThemeSwitcher locale={locale} />
        </div>
      </section>
      <section className={styles.settings__panel} aria-labelledby="settings-account">
        <h2 id="settings-account">{copy.account}</h2>
        <p>{copy.deletion}</p>
        <a className={styles.settings__delete} href={localizedCatalogPath(locale, deleteAccountPath)}>
          {getDeletionCopy(locale).title}
        </a>
      </section>
    </main>
  );
}
