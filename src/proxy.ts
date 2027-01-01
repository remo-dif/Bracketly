import { NextResponse, type NextRequest } from "next/server";
import { appOrigin, authClient } from "./auth/client";
import { isExpiredSession } from "./auth/session";
import { localeHeader, localizedCatalogPath, locationHeader } from "./i18n/routing";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const english = pathname === "/en" || pathname.startsWith("/en/");
  const path = english ? pathname.slice(3) || "/" : pathname;
  const safeHeaders = new Headers(request.headers);
  safeHeaders.set(localeHeader, english ? "en" : "it");
  safeHeaders.set(locationHeader, path + search);

  const respond = () => {
    safeHeaders.set("cookie", request.cookies.toString());
    return NextResponse.next({ request: { headers: safeHeaders } });
  };
  if (path !== "/organizer" && !path.startsWith("/organizer/")) return respond();

  let response = respond();
  const auth = authClient({
    getAll: () => request.cookies.getAll(),
    setAll: (updates, headers) => {
      for (const { name, value } of updates) request.cookies.set(name, value);
      const next = respond();
      for (const cookie of response.cookies.getAll()) next.cookies.set(cookie);
      for (const { name, value, options } of updates) next.cookies.set(name, value, options);
      for (const [name, value] of Object.entries(headers)) next.headers.set(name, value);
      response = next;
    },
  });
  const claims = await auth?.auth.getClaims();
  if (claims?.error && isExpiredSession(claims.error)) {
    const location = localizedCatalogPath(english ? "en" : "it", "/login?status=session-expired");
    // A server action POST must become a GET on the login destination.
    const expired = NextResponse.redirect(new URL(location, appOrigin() ?? request.nextUrl), 303);
    for (const cookie of response.cookies.getAll()) expired.cookies.set(cookie);
    expired.headers.set("Cache-Control", "private, no-store");
    return expired;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/", "/welcome", "/events/:path*", "/login", "/organizer/:path*", "/account-deleted", "/en/:path*"] };
