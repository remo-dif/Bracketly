import { cookies } from "next/headers";
import { appOrigin } from "./client";
import { sessionChangeParam, type SessionChange } from "./session-change";

const noticeCookie = "bracketly-session-notice";
const noticeOptions = {
  httpOnly: true,
  sameSite: "strict",
  path: "/api/session-notice",
} as const;

export async function sessionNoticePath(path: string, change: SessionChange) {
  const nonce = crypto.randomUUID();
  (await cookies()).set(noticeCookie, `${nonce}:${change}`, {
    ...noticeOptions,
    secure: appOrigin()?.startsWith("https:"),
    maxAge: 60,
  });
  return `${path}?${sessionChangeParam}=${nonce}`;
}

export async function consumeSessionNotice(nonce: string) {
  const store = await cookies();
  const [expectedNonce, change] = store.get(noticeCookie)?.value.split(":") ?? [];
  if (!expectedNonce || nonce !== expectedNonce) return null;

  store.set(noticeCookie, "", {
    ...noticeOptions,
    secure: appOrigin()?.startsWith("https:"),
    maxAge: 0,
  });
  return change;
}
