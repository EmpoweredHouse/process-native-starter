// Tier-2 E2E: proves the generated project is a working Phoenix umbrella
// with GSD/Accrete/community-skills wired in.
//
// Requires SMOKE_BARE_DIR to point at a project produced by `pns init`.
// See scripts/smoke.sh for the orchestrator.

import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  assertCommandSucceeds,
  bareAvailable,
  expectExists,
  getProjectDir,
} from "./lib/assertions";
import { BARE, PLACEHOLDER_KEYS } from "./lib/constants";

describe.skipIf(!bareAvailable())("environment (coffee-bare)", () => {
  const ctx = bareAvailable()
    ? getProjectDir("SMOKE_BARE_DIR")
    : ({ root: "", starter: "" } as ReturnType<typeof getProjectDir>);

  test("compiles cleanly", () => {
    // mix deps.get is required before compile because phx.new only writes mix.exs.
    assertCommandSucceeds("mix deps.get", { cwd: ctx.root, timeoutMs: 10 * 60 * 1000 });
    assertCommandSucceeds("mix compile --warnings-as-errors", {
      cwd: ctx.root,
      timeoutMs: 10 * 60 * 1000,
      env: { MIX_ENV: "dev" },
    });
  });

  test("frontend assets installed", () => {
    const assetsDir = path.join(ctx.root, "apps", `${BARE.otp}_web`, "assets");
    expectExists(assetsDir);

    // Phoenix 1.7+ manages esbuild/tailwind via Hex packages and ships no
    // assets/package.json. Only require node_modules when a package.json
    // is present (i.e. when the user has added JS deps).
    const pkgJson = path.join(assetsDir, "package.json");
    if (fs.existsSync(pkgJson)) {
      expectExists(path.join(assetsDir, "node_modules"));
    }
  });

  test("git history reflects bootstrap commit", () => {
    const lastSubject = assertCommandSucceeds("git log -1 --pretty=%s", { cwd: ctx.root }).trim();
    expect(lastSubject).toBe("chore: bootstrap Process Native project via pns init");
  });

  test("GSD wired (.planning/config.json + STATE.md)", () => {
    const cfg = path.join(ctx.root, ".planning", "config.json");
    const state = path.join(ctx.root, ".planning", "STATE.md");
    expectExists(cfg);
    expectExists(state);

    // config.json is parseable JSON
    const parsed = JSON.parse(fs.readFileSync(cfg, "utf-8"));
    expect(typeof parsed).toBe("object");

    // STATE.md has no leftover placeholders
    const stateContent = fs.readFileSync(state, "utf-8");
    for (const key of PLACEHOLDER_KEYS) {
      expect(stateContent.includes(key), `STATE.md still contains ${key}`).toBe(false);
    }
  });

  test("Accrete wired (.decisions/ present)", () => {
    expectExists(path.join(ctx.root, ".decisions"));
  });

  test("community skills installed", () => {
    for (const slug of ["react-dev", "phoenix-framework", "elixir-pro"]) {
      const skillDir = path.join(ctx.root, ".claude", "skills", slug);
      expectExists(skillDir);
    }
  });
});
