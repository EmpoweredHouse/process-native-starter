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

  // The root AGENTS.md task router promises that backend/frontend guidance lives at
  // apps/<otp>/AGENTS.md and apps/<otp>_web/AGENTS.md. These tests lock the contract:
  // the files exist, bridge correctly, identify themselves, and cover the promised topics.
  describe("per-app AGENTS.md / CLAUDE.md (router contract)", () => {
    const backendDir = `apps/${BARE.otp}`;
    const frontendDir = `apps/${BARE.otp}_web`;

    test("root AGENTS.md task router still points at per-app guides", () => {
      const root = fs.readFileSync(path.join(ctx.root, "AGENTS.md"), "utf-8");
      expect(root).toContain(`apps/${BARE.otp}/AGENTS.md`);
      expect(root).toContain(`apps/${BARE.otp}_web/AGENTS.md`);
    });

    test("backend CLAUDE.md bridges to sibling AGENTS.md and carries module identity", () => {
      const claude = fs.readFileSync(path.join(ctx.root, backendDir, "CLAUDE.md"), "utf-8");
      expect(claude).toMatch(/@AGENTS\.md/);
      expect(claude).toContain(BARE.module);
    });

    test("frontend CLAUDE.md bridges to sibling AGENTS.md and carries module identity", () => {
      const claude = fs.readFileSync(path.join(ctx.root, frontendDir, "CLAUDE.md"), "utf-8");
      expect(claude).toMatch(/@AGENTS\.md/);
      expect(claude).toContain(`${BARE.module}Web`);
    });

    test("backend AGENTS.md covers the topics the root router promises", () => {
      const guide = fs.readFileSync(path.join(ctx.root, backendDir, "AGENTS.md"), "utf-8");
      // Identity
      expect(guide).toContain(BARE.module);
      expect(guide).toContain(BARE.product);
      // Topics promised by the root task router for the backend app.
      // Match case-insensitively against headings/section markers so wording can evolve
      // without false negatives, but the contract stays enforced.
      const requiredTopics = [
        /contexts?/i,
        /schemas?/i,
        /migrations?/i,
        /querying|query/i,
        /testing/i,
        /error\s+handling/i,
      ];
      const missing = requiredTopics.filter((re) => !re.test(guide)).map(String);
      expect(missing, `backend AGENTS.md missing topics: ${missing.join(", ")}`).toEqual([]);
    });

    test("frontend AGENTS.md covers the topics the root router promises", () => {
      const guide = fs.readFileSync(path.join(ctx.root, frontendDir, "AGENTS.md"), "utf-8");
      // Identity
      expect(guide).toContain(`${BARE.module}Web`);
      expect(guide).toContain(BARE.product);
      // Topics promised by the root task router for the frontend app.
      const requiredTopics = [
        /liveview/i,
        /react/i,
        /component/i,
        /hook/i,
        /i18n|gettext/i,
        /testing/i,
      ];
      const missing = requiredTopics.filter((re) => !re.test(guide)).map(String);
      expect(missing, `frontend AGENTS.md missing topics: ${missing.join(", ")}`).toEqual([]);
    });
  });
});
