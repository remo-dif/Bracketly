import { requestLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { redirect } from "next/navigation";
import { serverAuth } from "@/auth/server";
import { signInWithDiscord } from "./actions";
import { LoginView } from "./login-view";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const locale = await requestLocale();
  const { status } = await searchParams;
  if (!status || status === "failed") {
    const auth = await serverAuth();
    const result = await auth?.auth.getUser();
    if (result?.data.user && !result.error) redirect(localizedCatalogPath(locale, "/organizer"));
  }
  return <LoginView locale={locale} status={status} signInWithDiscord={signInWithDiscord} />;
}
