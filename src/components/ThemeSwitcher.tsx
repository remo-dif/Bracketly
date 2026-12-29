"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { THEMES, type ThemeName } from "./ThemeProvider";

type ThemeOption = "system" | ThemeName;

function isThemeOption(value: string | undefined): value is ThemeOption {
  return value === "system" || THEMES.some((theme) => theme === value);
}

export function ThemeSwitcher() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <select aria-label="Theme" disabled className="min-h-11 rounded-lg border border-subtle bg-surface px-3 text-sm font-semibold text-content">
        <option>Theme</option>
      </select>
    );
  }

  const currentTheme = isThemeOption(theme) ? theme : "system";

  return (
    <select
      aria-label="Theme"
      value={currentTheme}
      onChange={(event) => {
        const value = event.target.value;
        if (isThemeOption(value)) setTheme(value);
      }}
      className="min-h-11 cursor-pointer rounded-lg border border-subtle bg-surface px-3 text-sm font-semibold text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="midnight">Midnight</option>
    </select>
  );
}
