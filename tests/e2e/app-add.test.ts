// Tier-2 E2E: per-app harness propagation (issue #8).
//
// Verifies that:
//   - `pns init` seeds the project-local per-app templates under .ai/pns/.
//   - `pns app add` plants a new app's harness, registers it in the root
//     AGENTS.md, leaves existing apps untouched, and keeps `pns validate` green.
//   - `pns validate` flags an app with no harness, and a missing templates dir,
//     and `--fix` backfills the templates.
//
// The mutating cases run against an isolated sandbox built from the bootstrapped
// project's harness subtree (markdown only) — the real $SMOKE_DIR is never touched.

import { afterAll, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  bareAvailable,
  getProjectDir,
  makeHarnessSandbox,
  runCommand,
} from "./lib/assertions";
import { BARE, PLACEHOLDER_KEYS } from "./lib/constants";

describe.skipIf(!bareAvailable())("per-app harness propagation (coffee-bare)", () => {
  const ctx = bareAvailable()
    ? getProjectDir("SMOKE_BARE_DIR")
    : ({ root: "", starter: "" } as ReturnType<typeof getProjectDir>);

  const cli = path.join(ctx.starter, "dist", "index.js");
  const apps = [BARE.otp, `${BARE.otp}_web`];
  const sandboxes: string[] = [];

  function sandbox(): string {
    const s = makeHarnessSandbox(ctx.root, apps);
    sandboxes.push(s);
    return s;
  }

  afterAll(() => {
    for (const s of sandboxes) fs.rmSync(s, { recursive: true, force: true });
  });

  test("init seeds .ai/pns/templates/app/{backend,web}/ with both files", () => {
    for (const kind of ["backend", "web"]) {
      for (const file of ["AGENTS.md", "CLAUDE.md"]) {
        const p = path.join(ctx.root, ".ai/pns/templates/app", kind, file);
        expect(fs.existsSync(p), `missing seeded template: ${p}`).toBe(true);
      }
    }
  });

  test("seeded templates resolve __KEY__ but keep {{…}} generator tokens", () => {
    const backend = fs.readFileSync(
      path.join(ctx.root, ".ai/pns/templates/app/backend/AGENTS.md"),
      "utf-8"
    );
    // Project-wide value resolved at init.
    expect(backend).toContain(BARE.product);
    // The new app's own identity is still a generator token.
    expect(backend).toContain("{{MODULE_NAME}}");
    expect(backend).toContain("{{OTP_APP}}");
  });

  test("app add plants a new backend app, registers it, leaves existing apps untouched", () => {
    const s = sandbox();
    const before = fs.readFileSync(path.join(s, "apps", BARE.otp, "AGENTS.md"), "utf-8");

    // Simulate `mix new apps/reporting --sup`.
    const appDir = path.join(s, "apps", "reporting");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "mix.exs"), "defmodule Reporting.MixProject do\nend\n");

    const res = runCommand(`node ${JSON.stringify(cli)} app add reporting --root ${JSON.stringify(s)}`, { cwd: s });
    expect(res.code, res.output).toBe(0);

    // New harness planted and fully substituted.
    const agents = fs.readFileSync(path.join(appDir, "AGENTS.md"), "utf-8");
    const claude = fs.readFileSync(path.join(appDir, "CLAUDE.md"), "utf-8");
    expect(agents).toContain("Reporting");
    expect(agents).not.toContain("{{");
    expect(claude).toMatch(/@AGENTS\.md/);
    // No project placeholders leaked into the generated app file.
    for (const key of PLACEHOLDER_KEYS) {
      expect(agents.includes(key), `app AGENTS.md leaked ${key}`).toBe(false);
    }

    // Registered in the root AGENTS.md (router + map).
    const root = fs.readFileSync(path.join(s, "AGENTS.md"), "utf-8");
    expect(root).toContain("apps/reporting/AGENTS.md");
    expect(root).toContain("`apps/reporting/`");

    // Existing app left byte-for-byte unchanged.
    const after = fs.readFileSync(path.join(s, "apps", BARE.otp, "AGENTS.md"), "utf-8");
    expect(after).toBe(before);

    // Validate stays green.
    expect(runCommand(`node ${JSON.stringify(cli)} validate --root ${JSON.stringify(s)}`, { cwd: s }).code).toBe(0);
  });

  test("app add is idempotent (skips files, no duplicate rows)", () => {
    const s = sandbox();
    const appDir = path.join(s, "apps", "billing");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "mix.exs"), "defmodule Billing.MixProject do\nend\n");

    const cmd = `node ${JSON.stringify(cli)} app add billing --kind backend --root ${JSON.stringify(s)}`;
    expect(runCommand(cmd, { cwd: s }).code).toBe(0);
    expect(runCommand(cmd, { cwd: s }).code).toBe(0);

    const root = fs.readFileSync(path.join(s, "AGENTS.md"), "utf-8");
    const routerRows = (root.match(/apps\/billing\/AGENTS\.md/g) || []).length;
    const mapRows = (root.match(/`apps\/billing\/`/g) || []).length;
    expect(routerRows).toBe(1);
    expect(mapRows).toBe(1);
  });

  test("--scaffold runs the web generator safely from the umbrella apps directory", () => {
    const s = sandbox();
    const binDir = path.join(s, "test-bin");
    const invocationFile = path.join(s, "mix-invocation.txt");
    fs.mkdirSync(binDir);
    fs.writeFileSync(
      path.join(binDir, "mix"),
      [
        "#!/bin/sh",
        `printf '%s\\n' \"$PWD\" \"$@\" > ${JSON.stringify(invocationFile)}`,
        'mkdir -p "$PWD/$2"',
        'printf "defmodule Placeholder.MixProject do\\nend\\n" > "$PWD/$2/mix.exs"',
      ].join("\n")
    );
    fs.chmodSync(path.join(binDir, "mix"), 0o755);

    const res = runCommand(
      `node ${JSON.stringify(cli)} app add analytics_web --scaffold --root ${JSON.stringify(s)}`,
      { cwd: s, env: { PATH: `${binDir}:${process.env.PATH ?? ""}` } }
    );
    expect(res.code, res.output).toBe(0);

    const invocation = fs.readFileSync(invocationFile, "utf-8").trim().split("\n");
    expect(invocation).toEqual([
      path.join(s, "apps"),
      "phx.new.web",
      "analytics_web",
      "--module",
      "AnalyticsWeb",
      "--no-install",
    ]);
    expect(fs.existsSync(path.join(s, "apps", "analytics_web", "AGENTS.md"))).toBe(
      true
    );
  });

  test("app add rejects unsafe app names before constructing paths", () => {
    const s = sandbox();
    const res = runCommand(
      `node ${JSON.stringify(cli)} app add ${JSON.stringify("../escaped")} --root ${JSON.stringify(s)}`,
      { cwd: s }
    );

    expect(res.code).toBe(1);
    expect(res.output).toContain("Invalid app name");
    expect(fs.existsSync(path.join(s, "escaped"))).toBe(false);
  });

  test("validate flags an umbrella app that carries no harness", () => {
    const s = sandbox();
    const appDir = path.join(s, "apps", "orphan");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "mix.exs"), "defmodule Orphan.MixProject do\nend\n");

    const res = runCommand(`node ${JSON.stringify(cli)} validate --root ${JSON.stringify(s)}`, { cwd: s });
    expect(res.code).toBe(1);
    expect(res.output).toContain("apps/orphan/");
  });

  test("validate fails on missing templates dir and --fix backfills it", () => {
    const s = sandbox();
    fs.rmSync(path.join(s, ".ai/pns/templates/app"), { recursive: true, force: true });

    expect(runCommand(`node ${JSON.stringify(cli)} validate --root ${JSON.stringify(s)}`, { cwd: s }).code).toBe(1);

    const fix = runCommand(`node ${JSON.stringify(cli)} validate --fix --root ${JSON.stringify(s)}`, { cwd: s });
    expect(fix.code, fix.output).toBe(0);

    for (const kind of ["backend", "web"]) {
      for (const file of ["AGENTS.md", "CLAUDE.md"]) {
        expect(fs.existsSync(path.join(s, ".ai/pns/templates/app", kind, file))).toBe(true);
      }
    }
    // Backfilled templates still carry the generator tokens for future apps.
    const backend = fs.readFileSync(path.join(s, ".ai/pns/templates/app/backend/AGENTS.md"), "utf-8");
    expect(backend).toContain("{{OTP_APP}}");

    expect(runCommand(`node ${JSON.stringify(cli)} validate --root ${JSON.stringify(s)}`, { cwd: s }).code).toBe(0);
  });
});
