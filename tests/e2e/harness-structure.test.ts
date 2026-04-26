// Tier-2 E2E: proves the harness overlay produces the expected file tree
// and that no template variables leaked into the generated project.

import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  assertAtRefsResolve,
  assertCommandSucceeds,
  assertNoPlaceholdersAnywhere,
  bareAvailable,
  expectExists,
  getProjectDir,
  walkTextFiles,
} from "./lib/assertions";
import { BARE, PLACEHOLDER_KEYS } from "./lib/constants";

interface Manifest {
  harness: string[];
  planning: string[];
}

describe.skipIf(!bareAvailable())("harness structure (coffee-bare)", () => {
  const ctx = bareAvailable()
    ? getProjectDir("SMOKE_BARE_DIR")
    : ({ root: "", starter: "" } as ReturnType<typeof getProjectDir>);

  const manifest: Manifest = JSON.parse(
    fs.readFileSync(path.join(import.meta.dir, "fixtures", "expected-manifest.json"), "utf-8")
  );

  test("pns validate exits 0", () => {
    const cli = path.join(ctx.starter, "dist", "index.js");
    expectExists(cli);
    // runValidation prints to stdout and returns exit code via process.
    // We rely on exit code; output captured for failure messages.
    assertCommandSucceeds(`node ${JSON.stringify(cli)} validate`, { cwd: ctx.root });
  });

  test("golden manifest: every expected harness file exists", () => {
    const missing: string[] = [];
    for (const rel of [...manifest.harness, ...manifest.planning]) {
      if (!fs.existsSync(path.join(ctx.root, rel))) missing.push(rel);
    }
    expect(missing, `missing files:\n${missing.join("\n")}`).toEqual([]);
  });

  test("no placeholder leakage anywhere in the project", () => {
    assertNoPlaceholdersAnywhere(ctx.root, PLACEHOLDER_KEYS);
  });

  test("client identity present in root AGENTS.md", () => {
    const content = fs.readFileSync(path.join(ctx.root, "AGENTS.md"), "utf-8");
    expect(content.includes(BARE.product), `AGENTS.md missing product name '${BARE.product}'`).toBe(true);
    expect(content.includes(BARE.client), `AGENTS.md missing client name '${BARE.client}'`).toBe(true);
  });

  test("@ refs resolve from every harness file (incl. app-level if present)", () => {
    assertAtRefsResolve(ctx.root);
  });

  test("CLAUDE.md delegation invariant: ≤5 non-empty lines and contains @AGENTS.md", () => {
    const offenders: string[] = [];
    for (const file of walkTextFiles(ctx.root)) {
      if (path.basename(file) !== "CLAUDE.md") continue;
      const content = fs.readFileSync(file, "utf-8");
      const nonEmpty = content.split("\n").filter((l) => l.trim()).length;
      const hasRef = /@(\.\.?\/(\.\.?\/)?)?AGENTS\.md/.test(content);
      if (nonEmpty > 5 || !hasRef) {
        offenders.push(`${path.relative(ctx.root, file)} (${nonEmpty} lines, hasRef=${hasRef})`);
      }
    }
    expect(offenders, `CLAUDE.md violations:\n${offenders.join("\n")}`).toEqual([]);
  });
});
