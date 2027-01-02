import { z } from "zod";
import { openLocalDemoDatabase, seedDemoEvents } from "./demo-seed-data.mts";

const organizerId = z.uuid().safeParse(process.argv[2]);
if (!organizerId.success || process.argv.length !== 3) {
  console.error("Usage: npm run db:seed:demo -- <local-organizer-id>");
  process.exitCode = 1;
} else {
  const db = openLocalDemoDatabase();
  try {
    await db.begin((tx) => seedDemoEvents(tx, organizerId.data));
    console.log("Seeded three demo events in local Supabase.");
  } catch (error) {
    console.error("Local demo seed failed:", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}
