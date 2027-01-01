import { cookies } from "next/headers";
import { authClient } from "./client";

export async function serverAuth(writable = false) {
  const store = await cookies();
  return authClient({
    getAll: () => store.getAll(),
    setAll: (updates) => {
      if (writable) {
        for (const { name, value, options } of updates) store.set(name, value, options);
      }
    },
  });
}

export async function deletionOAuth() {
  const store = await cookies();
  const name = "bracketly-deletion-oauth";
  return authClient({
    getAll: () => store.getAll(),
    setAll: (updates) => {
      for (const { name: key, value, options } of updates) {
        // The verification exchange may update PKCE storage, never the active session.
        if (key.startsWith(`${name}-`)) store.set(key, value, { ...options, maxAge: value ? 300 : 0 });
      }
    },
  }, name);
}
