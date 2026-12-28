import { z } from "zod";

const databaseUrl = z.url({ protocol: /^postgres(ql)?$/ });

export function readDatabaseUrl(value: string | undefined) {
  const result = databaseUrl.safeParse(value);
  if (!result.success) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection URL.");
  }
  return result.data;
}
