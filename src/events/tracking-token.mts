import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const metricSample = z.object({
  eventId: z.uuid(),
  token: z.string().regex(/^[A-Za-z0-9_-]{22}\.\d{10}\.\d{1,2}\.[A-Za-z0-9_-]{43}$/),
  source: z.enum(["catalog", "direct"]).optional(),
});

const lifetimeSeconds = 30 * 60;
const bucketSeconds = 24 * 60 * 60;

export function normalizeSource(src: string | null) {
  return src === "catalog" ? "catalog" : "direct";
}

function hmac(secret: string, context: string, value: string) {
  return createHmac("sha256", secret).update(context).update(":").update(value).digest();
}

export function issueTrackingToken(eventId: string, secret: string, now = Date.now()) {
  if (secret.length < 32 || !z.uuid().safeParse(eventId).success) return undefined;
  const expires = Math.floor(now / 1000) + lifetimeSeconds;
  const bucket = Math.floor(now / 1000 / bucketSeconds) % 31;
  const payload = `${randomBytes(16).toString("base64url")}.${expires}.${bucket}`;
  const signature = hmac(secret, "event-token", `${eventId}:${payload}`).toString("base64url");
  return `${payload}.${signature}`;
}

export function trackingHash(eventId: string, token: string, secret: string, now = Date.now()) {
  if (secret.length < 32 || !metricSample.safeParse({ eventId, token }).success) return null;
  const [nonce, expires, bucket, signature] = token.split(".");
  const seconds = Math.floor(now / 1000);
  if (Number(expires) <= seconds || Number(expires) > seconds + lifetimeSeconds) return null;
  const expected = hmac(secret, "event-token", `${eventId}:${nonce}.${expires}.${bucket}`).toString("base64url");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const issuedDay = Math.floor((Number(expires) - lifetimeSeconds) / bucketSeconds);
  if (Number(bucket) !== issuedDay % 31) return null;
  const dailyKey = hmac(secret, "event-hash-key", String(issuedDay)).toString("hex");
  return hmac(dailyKey, "event-render", `${eventId}:${nonce}`).toString("hex");
}
