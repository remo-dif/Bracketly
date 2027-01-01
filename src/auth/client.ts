import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

export function appOrigin() {
  const previewHost = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : undefined;
  const generatedOrigin = previewHost && /^[a-z0-9-]+\.vercel\.app$/.test(previewHost)
    ? `https://${previewHost}` : undefined;
  const value = process.env.APP_ORIGIN || generatedOrigin;
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
      return null;
    }
    return url.origin === value ? url.origin : null;
  } catch {
    return null;
  }
}

export function authClient(cookies: CookieMethodsServer, storageName?: string) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !appOrigin()) return null;

  return createServerClient(url, key, {
    cookies,
    cookieOptions: {
      name: storageName,
      httpOnly: true,
      sameSite: "lax",
      secure: appOrigin()?.startsWith("https:"),
      path: "/",
    },
  });
}
