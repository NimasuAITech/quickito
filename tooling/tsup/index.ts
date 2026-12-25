import { defineConfig, type Options } from "tsup";

// Shared tsup preset for all pre-built @nimasu packages.
// - ESM output with .js extension (Next/apps consume ESM)
// - .d.ts types; incremental/composite disabled (tsup's dts worker rejects them)
// - all @nimasu/* deps + heavy peers left external (not inlined into each bundle)
export function nimasuTsup(overrides: Options = {}): Options {
  return {
    entry: ["src/index.ts"],
    format: ["esm"],
    dts: { compilerOptions: { incremental: false, composite: false } },
    clean: true,
    sourcemap: true,
    outExtension: () => ({ js: ".js" }),
    external: [/^@nimasu\//, "react", "react-dom", "next", "drizzle-orm", "postgres"],
    ...overrides,
  };
}

export default defineConfig(nimasuTsup());

