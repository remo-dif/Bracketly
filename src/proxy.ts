import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "./auth/client";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/en" || request.nextUrl.pathname.startsWith("/en/")) {
    const headers = new Headers(request.headers);
    headers.set("x-bracketly-locale", "en");
    return NextResponse.next({ request: { headers } });
  }

  let response = NextResponse.next({ request });
  const auth = authClient({
    getAll: () => request.cookies.getAll(),
    setAll: (updates, headers) => {
      for (const { name, value } of updates) request.cookies.set(name, value);
      const next = NextResponse.next({ request });
      for (const cookie of response.cookies.getAll()) next.cookies.set(cookie);
      for (const { name, value, options } of updates) next.cookies.set(name, value, options);
      for (const [name, value] of Object.entries(headers)) next.headers.set(name, value);
      response = next;
    },
  });
  await auth?.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/organizer/:path*", "/en/:path*"] };
