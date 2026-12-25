import { runMigrations } from "@nimasu/db-core";

runMigrations("./drizzle").catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});

