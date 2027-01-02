"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { appOrigin } from "@/auth/client";
import { deletionConfigured, deletionProof, setDeletionProof } from "@/auth/account-deletion";
import { requireOrganizerSession } from "@/auth/organizer";
import { deletionOAuth } from "@/auth/server";
import { sessionNoticePath } from "@/auth/session-notice";
import { saveLocale } from "@/i18n/request";
import { deleteAccountPath, localizedCatalogPath } from "@/i18n/routing";

export async function reauthenticateForDeletion() {
  const { userId, locale } = await requireOrganizerSession();
  const fallback = localizedCatalogPath(locale, `${deleteAccountPath}?status=reauth-failed`);
  const auth = await deletionOAuth();
  const origin = appOrigin();
  if (!auth || !origin || !deletionConfigured()) redirect(fallback);

  await saveLocale(locale);
  await setDeletionProof("confirmed", null);
  const { data, error } = await auth.auth.signInWithOAuth({
    provider: "discord",
    options: {
      redirectTo: new URL("/auth/account-deletion", origin).href,
      queryParams: { prompt: "consent" },
    },
  });
  if (error || !data.url) redirect(fallback);
  await setDeletionProof("intent", userId);
  redirect(data.url);
}

export async function deleteAccount(formData: FormData) {
  const { userId, locale } = await requireOrganizerSession();
  const account = localizedCatalogPath(locale, deleteAccountPath);
  if (formData.get("confirm") !== "yes" || await deletionProof("confirmed") !== userId) {
    redirect(`${account}?status=confirmation-required`);
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) redirect(`${account}?status=delete-failed`);

  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const queue = await admin.from("account_analytics_cleanup").select("id", { head: true }).limit(0);
  if (queue.error) redirect(`${account}?status=delete-failed`);

  const result = await admin.auth.admin.deleteUser(userId, false);
  if (result.error && result.error.code !== "user_not_found") redirect(`${account}?status=delete-failed`);

  await setDeletionProof("confirmed", null);
  const store = await cookies();
  const sessionKey = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
  for (const { name } of store.getAll()) {
    if (name === sessionKey || name.startsWith(`${sessionKey}.`) ||
        name.startsWith(`${sessionKey}-`) || name.startsWith("bracketly-deletion-oauth-")) {
      store.set(name, "", { path: "/", httpOnly: true, secure: appOrigin()?.startsWith("https:"), maxAge: 0 });
    }
  }

  redirect(localizedCatalogPath(locale, await sessionNoticePath("/account-deleted", "signed-out")));
}
