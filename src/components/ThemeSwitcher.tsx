"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { THEMES, type ThemeName } from "./ThemeProvider";

type ThemeOption = "system" | ThemeName;

function ThemeIcon({ theme }: { theme: ThemeOption }) {
  if (theme === "light") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-full w-full">
        <circle cx="12" cy="12" r="3.25" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
      </svg>
    );
  }

  if (theme === "dark") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-full w-full">
        <path d="M20.25 15.15A8.5 8.5 0 0 1 8.85 3.75a8.5 8.5 0 1 0 11.4 11.4Z" />
      </svg>
    );
  }

  if (theme === "midnight") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-full w-full">
        <path d="m12 2 1.35 4.65L18 8l-4.65 1.35L12 14l-1.35-4.65L6 8l4.65-1.35L12 2ZM18.5 14l.65 2.35L21.5 17l-2.35.65L18.5 20l-.65-2.35L15.5 17l2.35-.65L18.5 14Z" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-full w-full">
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

function isThemeOption(value: string | undefined): value is ThemeOption {
  return value === "system" || THEMES.some((theme) => theme === value);
}

export function ThemeSwitcher() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <span className="relative inline-flex min-h-11 items-center">
        <span aria-hidden="true" className="pointer-events-none absolute inset-inline-start-3 inline-flex h-4 w-4 text-muted">
          <ThemeIcon theme="system" />
        </span>
        <select aria-label="Theme" disabled className="min-h-11 appearance-none rounded-lg border border-subtle bg-surface py-2 pe-9 ps-10 text-sm font-semibold text-content opacity-70">
          <option>System (auto)</option>
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute inset-inline-end-3 h-2 w-2 rotate-45 border-b border-r border-current text-muted" />
      </span>
    );
  }

  const currentTheme = isThemeOption(theme) ? theme : "system";

  return (
    <span className="relative inline-flex min-h-11 items-center">
      <span aria-hidden="true" className="pointer-events-none absolute inset-inline-start-3 inline-flex h-4 w-4 text-accent">
        <ThemeIcon theme={currentTheme} />
      </span>
      <select
        aria-label="Theme"
        value={currentTheme}
        onChange={(event) => {
          const value = event.target.value;
          if (isThemeOption(value)) setTheme(value);
        }}
        className="min-h-11 cursor-pointer appearance-none rounded-lg border border-subtle bg-surface py-2 pe-9 ps-10 text-sm font-semibold text-content shadow-sm transition-colors hover:border-accent hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <option value="system">System (auto)</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="midnight">Midnight</option>
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute inset-inline-end-3 h-2 w-2 rotate-45 border-b border-r border-current text-muted" />
    </span>
  );
}
