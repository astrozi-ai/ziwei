/**
 * The one test configuration (Vitest everywhere, as in the source repository).
 * Run it on the Bun runtime (`bun --bun vitest run`).
 */
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: import.meta.dirname,
  test: {
    include: ["packages/*/src/**/*.test.ts", "scripts/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
  },
});
