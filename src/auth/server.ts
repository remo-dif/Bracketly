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
