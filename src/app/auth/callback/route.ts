import { preferredLocale } from "@/i18n/request";
import { localizedCatalogPath } from "@/i18n/routing";
import { serverAuth } from "@/auth/server";
import { sessionNoticePath } from "@/auth/session-notice";
import { getAuthMessages } from "@/i18n/auth.mts";

function callbackRedirect(path: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const locale = await preferredLocale();
  const redirectTo = (path: string) => callbackRedirect(localizedCatalogPath(locale, path));
  const query = new URL(request.url).searchParams;
  const code = query.get("code");
  if (!code || query.has("error")) return redirectTo("/login?status=failed");

  const auth = await serverAuth(true);
  if (!auth) return redirectTo("/login?status=unavailable");

  const { data, error } = await auth.auth.exchangeCodeForSession(code);
  if (error || !data.user) return redirectTo("/login?status=failed");

  const metadataName: unknown = data.user.user_metadata.full_name;
  const name = typeof metadataName === "string"
    ? Array.from(metadataName.replace(/[\u0000-\u001f\u007f<>]/g, "").trim()).slice(0, 80).join("")
    : "";
  const displayName = name || getAuthMessages(locale).organizer;

  const { error: profileError } = await auth.from("users").upsert(
    { id: data.user.id, display_name: displayName },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (!profileError) {
    const { error: organizerError } = await auth.from("organizers").upsert(
      { display_name: displayName },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
    if (!organizerError) return redirectTo(await sessionNoticePath("/organizer", "signed-in"));
  }

  await auth.auth.signOut({ scope: "local" });
  return redirectTo("/login?status=failed");
}
