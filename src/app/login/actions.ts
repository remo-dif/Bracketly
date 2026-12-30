"use server";

import { redirect } from "next/navigation";
import { appOrigin } from "@/auth/client";
import { requestLocale, saveLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { serverAuth } from "@/auth/server";
import { sessionNoticePath } from "@/auth/session-notice";

export async function signInWithDiscord() {
  const locale = await requestLocale();
  await saveLocale(locale);
  const origin = appOrigin();
  const auth = await serverAuth(true);
  if (!origin || !auth) redirect(localizedCatalogPath(locale, "/login?status=unavailable"));

  const { data, error } = await auth.auth.signInWithOAuth({
    provider: "discord",
    options: { redirectTo: new URL("/auth/callback", origin).href },
  });
  if (error || !data.url) redirect(localizedCatalogPath(locale, "/login?status=failed"));
  redirect(data.url);
}

export async function signOut() {
  const locale = await requestLocale();
  const auth = await serverAuth(true);
  if (!auth) redirect(localizedCatalogPath(locale, "/login"));

  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error) redirect(localizedCatalogPath(locale, "/organizer?status=logout-failed"));
  redirect(localizedCatalogPath(locale, await sessionNoticePath("/", "signed-out")));
}
