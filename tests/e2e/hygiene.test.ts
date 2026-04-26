// Tier-2 E2E: hygiene checks against the *generated* project. Stronger than
// the existing CI hygiene check (which scans src/templates/ and seed/) —
// these run after substitution so they catch leakage that survives it.

import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import { bareAvailable, getProjectDir, walkTextFiles } from "./lib/assertions";

// Sentinel strings from prior client engagements that must not leak into a
// fresh starter. Add to this list whenever a real client name was ever
// hardcoded in templates or seed.
const FORBIDDEN_SUBSTRINGS = ["REH-MED", "clinic_native", "karol@appunite"];

// Subtrees where we forbid absolute filesystem paths from any developer's
// machine. Generated code shouldn't carry these — if it does, a template
// captured a real path during authoring.
const NO_ABSOLUTE_PATH_DIRS = [".ai", ".claude", ".planning", "apps", "scripts"];
const ABSOLUTE_PATH_PATTERNS: RegExp[] = [/\/Users\//, /\/home\//, /^[A-Z]:\\\\/m];

describe.skipIf(!bareAvailable())("hygiene (coffee-bare)", () => {
  const ctx = bareAvailable()
    ? getProjectDir("SMOKE_BARE_DIR")
    : ({ root: "", starter: "" } as ReturnType<typeof getProjectDir>);

  test("no hardcoded client refs anywhere in generated project", () => {
    const offenders: Array<{ file: string; matches: string[] }> = [];
    for (const file of walkTextFiles(ctx.root)) {
      const content = fs.readFileSync(file, "utf-8");
      const hits = FORBIDDEN_SUBSTRINGS.filter((s) => content.includes(s));
      if (hits.length > 0) offenders.push({ file: path.relative(ctx.root, file), matches: hits });
    }
    expect(
      offenders,
      `forbidden substrings found:\n${offenders.map((o) => `  ${o.file}: ${o.matches.join(", ")}`).join("\n")}`
    ).toEqual([]);
  });

  test("no developer-machine absolute paths in harness/app dirs", () => {
    const offenders: string[] = [];
    for (const subtree of NO_ABSOLUTE_PATH_DIRS) {
      const root = path.join(ctx.root, subtree);
      if (!fs.existsSync(root)) continue;
      for (const file of walkTextFiles(root)) {
        const content = fs.readFileSync(file, "utf-8");
        if (ABSOLUTE_PATH_PATTERNS.some((re) => re.test(content))) {
          offenders.push(path.relative(ctx.root, file));
        }
      }
    }
    expect(offenders, `absolute path leakage:\n${offenders.join("\n")}`).toEqual([]);
  });

  test("no TODO_TEMPLATE markers in templates (soft eval)", () => {
    // Reserved for a future convention. Passes today because we don't use
    // TODO_TEMPLATE markers; will catch them if we adopt the convention later.
    const offenders: string[] = [];
    for (const file of walkTextFiles(ctx.root)) {
      const content = fs.readFileSync(file, "utf-8");
      if (content.includes("TODO_TEMPLATE")) offenders.push(path.relative(ctx.root, file));
    }
    expect(offenders, `unresolved TODO_TEMPLATE markers:\n${offenders.join("\n")}`).toEqual([]);
  });
});
