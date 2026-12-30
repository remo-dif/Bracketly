import { isSessionChange } from "@/auth/session-change";
import { consumeSessionNotice } from "@/auth/session-notice";

export async function POST(request: Request) {
  const nonce = await request.text();
  const change = await consumeSessionNotice(nonce);
  const headers = { "Cache-Control": "private, no-store" };
  return isSessionChange(change)
    ? Response.json(change, { headers })
    : new Response(null, { status: 204, headers });
}
