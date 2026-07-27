import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Walk up from `startDir` to find a generated project's root — the nearest
 * ancestor that contains a `.ai/` directory. Returns null if none is found.
 *
 * Used by commands that operate *inside* a bootstrapped project (`validate`,
 * `app add`) so they work from any subdirectory.
 */
export function findRepoRoot(startDir: string): string | null {
  let dir = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(dir, ".ai"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Walk up from `startDir` to find the `pns` starter root — the directory that
 * ships `src/templates/` and `seed/`. Used to resolve the bundled overlay
 * payload (e.g. when backfilling templates into an older project under `--fix`).
 */
export function findStarterRoot(startDir: string): string {
  let dir = path.resolve(startDir);
  while (true) {
    if (
      fs.existsSync(path.join(dir, "src", "templates")) &&
      fs.existsSync(path.join(dir, "seed"))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error(
        `Could not locate starter root (no src/templates found above ${startDir})`
      );
    }
    dir = parent;
  }
}

/**
 * Convert a snake_case OTP app name to a PascalCase Elixir module name.
 * `reporting_web` → `ReportingWeb`. Mirrors how init derives module names.
 */
export function snakeToPascal(name: string): string {
  return name
    .split(/[_-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}
