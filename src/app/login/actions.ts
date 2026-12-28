"use server";

import { redirect } from "next/navigation";
import { appOrigin } from "@/auth/client";
import { serverAuth } from "@/auth/server";

export async function signInWithDiscord() {
  const origin = appOrigin();
  const auth = await serverAuth(true);
  if (!origin || !auth) redirect("/login?status=unavailable");

  const { data, error } = await auth.auth.signInWithOAuth({
    provider: "discord",
    options: { redirectTo: new URL("/auth/callback", origin).href },
  });
  if (error || !data.url) redirect("/login?status=failed");
  redirect(data.url);
}

export async function signOut() {
  const auth = await serverAuth(true);
  if (!auth) redirect("/login");

  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error) redirect("/organizer?status=logout-failed");
  redirect("/");
}
