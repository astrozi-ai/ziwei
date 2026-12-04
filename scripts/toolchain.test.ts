// Guards the toolchain contract shared with the source repository: one Bun version, one Node
// version, and Biome linting only what this repository owns (exports are linted at their source).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const root = join(import.meta.dirname, "..");
const json = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));

/** packages/<dir> that arrive by export: they carry a source.json. */
function exportedDirs(): string[] {
  return readdirSync(join(root, "packages"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, "packages", entry.name, "source.json")))
    .map((entry) => entry.name)
    .sort();
}

describe("toolchain", () => {
  test("Bun comes from packageManager, and CI reads it from there", () => {
    expect(json("package.json").packageManager).toMatch(/^bun@\d+\.\d+\.\d+$/);
    for (const workflow of readdirSync(join(root, ".github/workflows"))) {
      const text = readFileSync(join(root, ".github/workflows", workflow), "utf8");
      expect(text).not.toMatch(/bun-version:/);
      expect(text).not.toMatch(/node-version:/);
    }
  });

  test("Node comes from .nvmrc", () => {
    expect(readFileSync(join(root, ".nvmrc"), "utf8")).toMatch(/^\d+\.\d+\.\d+\n$/);
  });

  test("Biome skips exactly the exported packages and the exported source check", () => {
    const negated = (json("biome.json").files.includes as string[])
      .filter((pattern) => pattern.startsWith("!") && !pattern.startsWith("!**/"))
      .map((pattern) => pattern.slice(1))
      .sort();
    expect(negated).toEqual(["scripts/check-source.ts", ...exportedDirs().map((dir) => `packages/${dir}`)].sort());
  });
});
