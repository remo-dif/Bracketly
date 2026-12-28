import Link from "next/link";
import { authMessages } from "@/i18n/auth.mts";
import { signInWithDiscord } from "./actions";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { status } = await searchParams;
  const message = status === "failed" ? authMessages.failed
    : status === "unavailable" ? authMessages.unavailable : null;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-6 py-20">
      <h1 className="font-display text-5xl font-bold">{authMessages.login}</h1>
      {message && <p role="alert">{message}</p>}
      <form action={signInWithDiscord}>
        <button className="auth-button" type="submit">{authMessages.discord}</button>
      </form>
      <Link className="underline" href="/">{authMessages.back}</Link>
    </main>
  );
}
