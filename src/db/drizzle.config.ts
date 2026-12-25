import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "drizzle-kit";

// Quickito (manufacturing) migration config. Owns ./drizzle (its own journal + snapshot).
// Run: VERTICAL_SCHEMA=quickito pnpm --filter @nimasu/qk-db generate
function loadEnvUrl(): string | undefined {
  const fromEnv = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  if (fromEnv) return fromEnv;
  try {
    const envFile = readFileSync(resolve(__dirname, "../../apps/web/.env.local"), "utf8");
    const vars: Record<string, string> = {};
    for (const line of envFile.split("\n")) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!match) continue;
      vars[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
    }
    return vars.DATABASE_DIRECT_URL ?? vars.DATABASE_URL;
  } catch {
    return undefined;
  }
}

const url = loadEnvUrl();
if (!url) throw new Error("DATABASE_DIRECT_URL or DATABASE_URL must be set");

export default defineConfig({
  schema: "./src/schema.generate.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
  verbose: true,
  strict: true,
});

