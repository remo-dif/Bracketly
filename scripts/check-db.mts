import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { readDatabaseUrl } from "../src/db/config.mts";

async function checkDatabase() {
  const client = postgres(readDatabaseUrl(process.env.DATABASE_URL), { max: 1, connect_timeout: 5 });
  try {
    await drizzle(client).execute(sql`select 1`);
    console.log("Supabase PostgreSQL connection verified through Drizzle.");
  } finally {
    await client.end();
  }
}

checkDatabase().catch(() => {
  console.error("Database check failed. Verify DATABASE_URL and that local Supabase is running.");
  process.exitCode = 1;
});
