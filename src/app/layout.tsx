import type { Metadata } from "next";
import { Suspense } from "react";
import { requestLocale } from "@/i18n/request";
import { ThemeProvider } from "@/components/ThemeProvider";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { messages } from "../i18n/messages.mts";
import { SessionSync } from "./session-sync";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  return { title: "Bracketly", description: messages[locale].description };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await requestLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <Suspense fallback={null}><SessionSync /></Suspense>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
