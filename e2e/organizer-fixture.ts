import type { BrowserContext } from "@playwright/test";

export async function signInFixture(context: BrowserContext, baseURL: string, marker = "Zml4dHVyZQ",
  userId = "00000000-0000-4000-8000-000000000401") {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: userId, exp: expires, role: "authenticated",
  })}.${marker}`;
  // The fixture API serves a synthetic user. PostgreSQL authorization is tested separately.
  await context.addCookies([{
    url: baseURL,
    name: "sb-127-auth-token",
    value: `base64-${encode({ access_token: accessToken, refresh_token: "fixture", expires_at: expires, token_type: "bearer" })}`,
  }]);
}
