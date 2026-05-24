// Tier-2 E2E: proves the --discovery-dir flow seeds realistic content into
// the right destinations without mutating the discovery files themselves.

import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, test } from "bun:test";
import {
  assertCommandSucceeds,
  bareAvailable,
  discoAvailable,
  expectExists,
  getProjectDir,
} from "./lib/assertions";

// Mapping mirrors src/lib/discovery.ts:DISCOVERY_MAPPINGS — the test asserts
// each entry resolves correctly. We duplicate the constant rather than
// importing it because src/ is built to dist/ at runtime; keeping this list
// here means the test fails loudly if discovery.ts ever drifts.
const EXPECTED_MAPPINGS: ReadonlyArray<{ source: string; dest: string }> = [
  { source: "domain-model.md", dest: ".ai/reference/domain/DOMAIN-DISCOVERY.md" },
  { source: "gap-analysis.md", dest: ".ai/reference/domain/GAP-ANALYSIS.md" },
  { source: "integration-map.md", dest: ".ai/reference/tech/INTEGRATION-MAP.md" },
  { source: "product-backlog.md", dest: ".ai/reference/domain/PRODUCT-BACKLOG.md" },
  { source: "milestone-plan.md", dest: ".ai/reference/domain/MILESTONE-PLAN.md" },
];

function sha256(file: string): string {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

describe.skipIf(!discoAvailable())("discovery seeding (coffee-disco)", () => {
  const disco = discoAvailable()
    ? getProjectDir("SMOKE_DISCO_DIR")
    : ({ root: "", starter: "" } as ReturnType<typeof getProjectDir>);

  test("all 5 artifacts seeded to expected destinations", () => {
    const missing: string[] = [];
    for (const m of EXPECTED_MAPPINGS) {
      const dest = path.join(disco.root, m.dest);
      if (!fs.existsSync(dest)) missing.push(m.dest);
    }
    expect(missing, `missing seeded artifacts:\n${missing.join("\n")}`).toEqual([]);
  });

  test("seeded files are byte-identical to their sources", () => {
    const fixtureDir = path.join(disco.starter, "tests", "fixtures", "discovery-sample");
    const drift: string[] = [];
    for (const m of EXPECTED_MAPPINGS) {
      const src = path.join(fixtureDir, m.source);
      const dest = path.join(disco.root, m.dest);
      if (!fs.existsSync(src) || !fs.existsSync(dest)) continue;
      const a = sha256(src);
      const b = sha256(dest);
      if (a !== b) drift.push(`${m.source} (src=${a.slice(0, 8)}, dest=${b.slice(0, 8)})`);
    }
    expect(drift, `byte drift in seeded artifacts:\n${drift.join("\n")}`).toEqual([]);
  });

  test("foundation prompt enriched with Domain Context section", () => {
    // step7SeedDiscovery appends to seed/foundation-prompt.md in the *starter*.
    // scripts/smoke.sh keeps a snapshot for verification, then restores the
    // original. The snapshot path is exposed via SMOKE_FOUNDATION_SNAPSHOT.
    const snapshot = process.env.SMOKE_FOUNDATION_AFTER;
    if (!snapshot) {
      throw new Error("SMOKE_FOUNDATION_AFTER not set — scripts/smoke.sh must export the snapshot path");
    }
    const content = fs.readFileSync(snapshot, "utf-8");
    expect(content.includes("## Domain Context (from Phase 2: Process Mapping & IT Audit)")).toBe(
      true
    );
    // Sanity: lists at least one of the seeded files.
    expect(content.includes(".ai/reference/domain/DOMAIN-DISCOVERY.md")).toBe(true);
  });

  test("discovery seeded files do not break pns validate", () => {
    const cli = path.join(disco.starter, "dist", "index.js");
    expectExists(cli);
    assertCommandSucceeds(`node ${JSON.stringify(cli)} validate`, { cwd: disco.root });
  });
});

// Negative check — bare project should NOT have discovery files.
describe.skipIf(!bareAvailable())("discovery NOT seeded (coffee-bare)", () => {
  const bare = bareAvailable()
    ? getProjectDir("SMOKE_BARE_DIR")
    : ({ root: "", starter: "" } as ReturnType<typeof getProjectDir>);

  test("bare project has no discovery artifacts", () => {
    const present: string[] = [];
    for (const m of EXPECTED_MAPPINGS) {
      if (fs.existsSync(path.join(bare.root, m.dest))) present.push(m.dest);
    }
    expect(present, `bare project unexpectedly has discovery files:\n${present.join("\n")}`).toEqual(
      []
    );
  });
});
