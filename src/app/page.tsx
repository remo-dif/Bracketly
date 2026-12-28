import Link from "next/link";
import { authMessages } from "../i18n/auth.mts";
import { defaultLocale, messages } from "../i18n/messages.mts";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
      <h1 className="font-display text-5xl font-bold tracking-tight text-primary sm:text-7xl">
        Bracketly
      </h1>
      <p className="mt-4 max-w-md text-lg text-muted-foreground">
        {messages[defaultLocale].description}
      </p>
      <Link className="mt-5 inline-flex min-h-12 items-center text-primary underline" href="/login">
        {authMessages.login}
      </Link>
    </main>
  );
}
