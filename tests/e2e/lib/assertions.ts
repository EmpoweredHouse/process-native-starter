import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { expect } from "bun:test";

// Files/dirs that should never be scanned for placeholder leakage or @ refs.
// Mirrors EXCLUDED_DIRS in src/lib/validate.ts plus a few generated bits.
const SCAN_EXCLUDED_DIRS = new Set([
  "node_modules",
  "deps",
  "_build",
  ".git",
  ".elixir_ls",
  "dist",
  ".agents",
  "priv/static",
]);

const TEXT_EXTENSIONS = new Set([
  ".md",
  ".ex",
  ".exs",
  ".eex",
  ".heex",
  ".leex",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".json",
  ".yml",
  ".yaml",
  ".toml",
  ".css",
  ".scss",
  ".html",
  ".sh",
  ".env",
]);

export interface ProjectContext {
  /** Absolute path to the generated project root. */
  root: string;
  /** Absolute path to the starter repo root (where dist/index.js lives). */
  starter: string;
}

/** Resolve a project context from one of the SMOKE_*_DIR env vars. */
export function getProjectDir(envVar: "SMOKE_BARE_DIR" | "SMOKE_DISCO_DIR"): ProjectContext {
  const root = process.env[envVar];
  if (!root) {
    throw new Error(
      `${envVar} not set. Run via 'PNS_E2E=1 bun run smoke', or export ${envVar} pointing at a generated project.`
    );
  }
  if (!fs.existsSync(root)) {
    throw new Error(`${envVar}=${root} does not exist`);
  }
  // The starter root is where this test's package.json lives. We climb from
  // cwd because `bun test` runs from the starter root.
  const starter = findStarterRoot(process.cwd());
  return { root, starter };
}

/** Whether SMOKE_BARE_DIR is set (and not the explicit "skip" sentinel). */
export function bareAvailable(): boolean {
  const v = process.env.SMOKE_BARE_DIR;
  return Boolean(v) && v !== "skip";
}

/** Whether SMOKE_DISCO_DIR is set (and not the explicit "skip" sentinel). */
export function discoAvailable(): boolean {
  const v = process.env.SMOKE_DISCO_DIR;
  return Boolean(v) && v !== "skip";
}

/** Whether the SMOKE_DISCO_DIR is the literal "skip" sentinel. */
export function discoSkipped(): boolean {
  return process.env.SMOKE_DISCO_DIR === "skip";
}

function findStarterRoot(start: string): string {
  let dir = start;
  while (dir !== path.dirname(dir)) {
    const pkg = path.join(dir, "package.json");
    if (fs.existsSync(pkg)) {
      try {
        const data = JSON.parse(fs.readFileSync(pkg, "utf-8"));
        if (data.name === "process-native-starter") return dir;
      } catch {
        // ignore parse failures; keep walking
      }
    }
    dir = path.dirname(dir);
  }
  throw new Error(`Could not locate process-native-starter root from ${start}`);
}

export function assertFileExists(absPath: string, hint?: string): void {
  if (!fs.existsSync(absPath)) {
    throw new Error(`Expected file to exist: ${absPath}${hint ? ` (${hint})` : ""}`);
  }
}

export function assertDirExists(absPath: string, hint?: string): void {
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isDirectory()) {
    throw new Error(`Expected directory to exist: ${absPath}${hint ? ` (${hint})` : ""}`);
  }
}

/**
 * Walk a directory and yield text-file paths suitable for scanning.
 * Skips binaries, node_modules, deps, _build, .git, etc.
 */
export function* walkTextFiles(root: string): IterableIterator<string> {
  const stack: string[] = [root];
  while (stack.length) {
    const dir = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SCAN_EXCLUDED_DIRS.has(entry.name)) continue;
        // .ai/pns/templates holds pns-managed per-app templates that retain
        // `{{…}}` generator tokens by design — not generated-project content.
        const rel = path.relative(root, full).split(path.sep).join("/");
        if (rel === ".ai/pns/templates" || rel.startsWith(".ai/pns/templates/")) continue;
        stack.push(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        // Allow extensionless dotfiles (.env.default, .credo.exs already covered)
        if (ext && !TEXT_EXTENSIONS.has(ext)) continue;
        if (!ext && !entry.name.startsWith(".")) continue;
        yield full;
      }
    }
  }
}

/** Assert a single file contains no `__VAR__` placeholders from `keys`. */
export function assertNoPlaceholders(file: string, keys: readonly string[]): void {
  const content = fs.readFileSync(file, "utf-8");
  const found: string[] = [];
  for (const key of keys) {
    if (content.includes(key)) found.push(key);
  }
  if (found.length > 0) {
    throw new Error(`${file} still contains placeholders: ${found.join(", ")}`);
  }
}

/** Assert no file under `root` contains any placeholder from `keys`. */
export function assertNoPlaceholdersAnywhere(root: string, keys: readonly string[]): void {
  const offenders: Array<{ file: string; keys: string[] }> = [];
  for (const file of walkTextFiles(root)) {
    const content = fs.readFileSync(file, "utf-8");
    const hits = keys.filter((k) => content.includes(k));
    if (hits.length > 0) {
      offenders.push({ file: path.relative(root, file), keys: hits });
    }
  }
  if (offenders.length > 0) {
    const summary = offenders
      .slice(0, 10)
      .map((o) => `  ${o.file}: ${o.keys.join(", ")}`)
      .join("\n");
    const more = offenders.length > 10 ? `\n  …and ${offenders.length - 10} more` : "";
    throw new Error(`Placeholder leakage in ${offenders.length} file(s):\n${summary}${more}`);
  }
}

/**
 * Verify every `@file.md` reference in AGENTS.md / CLAUDE.md files resolves
 * to a real file (relative to the file's directory, then to repoRoot).
 * Mirrors pass 1 of src/lib/validate.ts but is callable inline.
 */
export function assertAtRefsResolve(repoRoot: string): void {
  const harnessFiles: string[] = [];
  for (const file of walkTextFiles(repoRoot)) {
    const base = path.basename(file);
    if (base === "AGENTS.md" || base === "CLAUDE.md") harnessFiles.push(file);
  }
  const broken: Array<{ file: string; ref: string }> = [];
  const atRefPattern = /@([A-Za-z0-9_/.\-]+\.md)/g;
  for (const file of harnessFiles) {
    const content = fs.readFileSync(file, "utf-8");
    const dir = path.dirname(file);
    let match: RegExpExecArray | null;
    while ((match = atRefPattern.exec(content)) !== null) {
      const ref = match[1];
      const rel = path.join(dir, ref);
      const root = path.join(repoRoot, ref);
      if (!fs.existsSync(rel) && !fs.existsSync(root)) {
        broken.push({ file: path.relative(repoRoot, file), ref });
      }
    }
  }
  if (broken.length > 0) {
    const summary = broken.map((b) => `  ${b.file} → @${b.ref}`).join("\n");
    throw new Error(`Broken @ refs:\n${summary}`);
  }
}

/** Run a shell command, capturing stdout/stderr; throw with output on non-zero exit. */
export function assertCommandSucceeds(
  cmd: string,
  opts: { cwd: string; timeoutMs?: number; env?: NodeJS.ProcessEnv } = { cwd: process.cwd() }
): string {
  try {
    return execSync(cmd, {
      cwd: opts.cwd,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: opts.timeoutMs ?? 5 * 60 * 1000,
      env: { ...process.env, ...opts.env },
    });
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; status?: number; message: string };
    const tail = (e.stderr || e.stdout || e.message).slice(-2000);
    throw new Error(`Command failed (exit ${e.status ?? "?"}): ${cmd}\n--- output (tail) ---\n${tail}`);
  }
}

/** Convenience: a typed expect that explains its argument on failure. */
export function expectExists(absPath: string): void {
  expect(fs.existsSync(absPath), `expected to exist: ${absPath}`).toBe(true);
}

/**
 * Run a command and return its exit code and combined output without throwing.
 * Use when a test needs to assert on a non-zero exit (e.g. validate failures).
 */
export function runCommand(
  cmd: string,
  opts: { cwd: string; timeoutMs?: number; env?: NodeJS.ProcessEnv } = {
    cwd: process.cwd(),
  }
): { code: number; output: string } {
  try {
    const output = execSync(cmd, {
      cwd: opts.cwd,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: opts.timeoutMs ?? 60 * 1000,
      env: { ...process.env, ...opts.env },
    });
    return { code: 0, output };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; status?: number; message: string };
    return { code: e.status ?? 1, output: (e.stdout ?? "") + (e.stderr ?? e.message ?? "") };
  }
}

/**
 * Build an isolated sandbox project from a generated project's harness subtree
 * — `.ai/`, the root AGENTS.md/CLAUDE.md, and each app's harness files plus a
 * mix.exs stub. Cheap (markdown only) and safe to mutate, so `pns app add` and
 * `pns validate` negative cases can run without touching the real $SMOKE_DIR.
 */
export function makeHarnessSandbox(srcRoot: string, appNames: string[]): string {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "pns-sandbox-"));

  fs.cpSync(path.join(srcRoot, ".ai"), path.join(sandbox, ".ai"), { recursive: true });
  for (const f of ["AGENTS.md", "CLAUDE.md"]) {
    fs.copyFileSync(path.join(srcRoot, f), path.join(sandbox, f));
  }
  for (const name of appNames) {
    const appDir = path.join(sandbox, "apps", name);
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(
      path.join(appDir, "mix.exs"),
      `defmodule ${name}.MixProject do\nend\n`
    );
    for (const f of ["AGENTS.md", "CLAUDE.md"]) {
      const src = path.join(srcRoot, "apps", name, f);
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(appDir, f));
    }
  }
  return sandbox;
}
