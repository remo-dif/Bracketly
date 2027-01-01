import { deletionProof, setDeletionProof } from "@/auth/account-deletion";
import { deletionOAuth, serverAuth } from "@/auth/server";
import { preferredLocale } from "@/i18n/request";
import { deleteAccountPath, localizedCatalogPath } from "@/i18n/routing";

export async function GET(request: Request) {
  const locale = await preferredLocale();
  const back = (status: string) => new Response(null, {
    status: 303,
    headers: {
      Location: localizedCatalogPath(locale, `${deleteAccountPath}?status=${status}`),
      "Cache-Control": "private, no-store",
    },
  });
  const expected = await deletionProof("intent");
  const code = new URL(request.url).searchParams.get("code");
  if (!expected || !code) return back("reauth-failed");

  await setDeletionProof("intent", null);
  const [auth, oauth] = await Promise.all([serverAuth(), deletionOAuth()]);
  if (!auth || !oauth) return back("reauth-failed");
  const { data: current } = await auth.auth.getUser();
  if (current.user?.id !== expected) return back("reauth-failed");

  const { data, error } = await oauth.auth.exchangeCodeForSession(code);
  if (error || data.user?.id !== expected || !data.session?.provider_token) {
    return back("reauth-failed");
  }

  await setDeletionProof("confirmed", expected);
  return back("review");
}
