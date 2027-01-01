import { NextResponse } from "next/server";
import { deleteAccountPath, localizedCatalogPath, localeCookie, localeCookieOptions, settingsPath } from "@/i18n/routing";

export function GET(request: Request) {
  const url = new URL(request.url);
  const locale = url.searchParams.get("locale");
  if (locale !== "it" && locale !== "en") return new Response(null, { status: 400 });

  const requested = url.searchParams.get("next") || "/";
  const destination = new URL(URL.canParse(requested, url.origin) ? requested : "/", url.origin);
  const path = destination.pathname.replace(/^\/en(?=\/|$)/, "") || "/";
  const allowed = destination.origin === url.origin && (
    path === "/" || path === "/welcome" || path === "/login" || path === "/organizer" ||
    path === settingsPath || path === deleteAccountPath ||
    /^\/(?:events|organizer\/events)\/[a-zA-Z0-9-]+(?:\/report)?$/.test(path)
  );
  const target = localizedCatalogPath(locale, allowed ? path + destination.search : "/");
  const response = new NextResponse(null, {
    status: 303, headers: { Location: target, "Cache-Control": "private, no-store" },
  });
  response.cookies.set(localeCookie, locale, { ...localeCookieOptions, secure: url.protocol === "https:" });
  return response;
}
