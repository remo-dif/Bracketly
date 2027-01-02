"use client";

import { useId, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { getCatalogCopy, type CatalogLocale } from "@/i18n/catalog";
import { THEMES } from "./ThemeProvider";
import styles from "./theme-switcher.module.css";

const themeOptions = ["system", ...THEMES] as const;
const subscribe = () => () => {};

export function ThemeSwitcher({ locale = "it" }: { locale?: CatalogLocale }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const { theme, setTheme } = useTheme();
  const id = useId();
  const copy = getCatalogCopy(locale);
  const labels = {
    system: copy.themeSystem,
    light: copy.themeLight,
    dark: copy.themeDark,
    midnight: copy.themeMidnight,
  };
  const currentTheme = mounted ? themeOptions.find((option) => option === theme) ?? "system" : "system";

  return (
    <div className={styles.picker}>
      <label htmlFor={id} className={styles.label}>
        {copy.themeLabel}
        <span className={styles.control}>
          <span aria-hidden="true" className={styles.swatch} />
          <select
            id={id}
            className={styles.select}
            disabled={!mounted}
            value={currentTheme}
            onChange={(event) => setTheme(event.target.value)}
          >
            {themeOptions.map((option) => (
              <option key={option} value={option}>{labels[option]}</option>
            ))}
          </select>
          <svg aria-hidden="true" className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </label>
    </div>
  );
}
