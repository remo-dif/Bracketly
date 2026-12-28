import type { Metadata, Viewport } from "next";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { defaultLocale, messages } from "../i18n/messages.mts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bracketly",
  description: messages[defaultLocale].description,
};

export const viewport: Viewport = { colorScheme: "dark" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang={defaultLocale}><body>{children}</body></html>;
}
