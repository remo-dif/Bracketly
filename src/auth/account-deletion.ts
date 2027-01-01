import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { appOrigin } from "./client";

const options = { httpOnly: true, sameSite: "lax", path: "/" } as const;
const userId = z.uuid();
const names = { intent: "bracketly-deletion-intent", confirmed: "bracketly-deletion-confirmed" } as const;

function proofSignature(kind: keyof typeof names, payload: string) {
  const secret = process.env.ACCOUNT_DELETION_SECRET;
  return secret && secret.length >= 32
    ? createHmac("sha256", secret).update(`${names[kind]}:${payload}`).digest()
    : null;
}

export function deletionConfigured() {
  return Boolean(process.env.SUPABASE_SECRET_KEY && proofSignature("intent", ""));
}

export async function deletionProof(kind: keyof typeof names) {
  const value = (await cookies()).get(names[kind])?.value;
  const [id, expiry, signature, extra] = value?.split(":") ?? [];
  if (!userId.safeParse(id).success || !(Number(expiry) > Date.now()) ||
      !signature || extra !== undefined || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const expected = proofSignature(kind, `${id}:${expiry}`);
  return expected && timingSafeEqual(expected, Buffer.from(signature, "hex")) ? id : null;
}

export async function setDeletionProof(kind: keyof typeof names, id: string | null) {
  const maxAge = id === null ? 0 : 300;
  const payload = `${id}:${Date.now() + maxAge * 1000}`;
  const signature = id ? proofSignature(kind, payload) : null;
  if (id && !signature) throw new Error("Account deletion is unavailable");
  (await cookies()).set(names[kind], signature ? `${payload}:${signature.toString("hex")}` : "", {
    ...options, secure: appOrigin()?.startsWith("https:"), maxAge,
  });
}
