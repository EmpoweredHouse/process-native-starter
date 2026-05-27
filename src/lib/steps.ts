import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { log } from "./log.js";
import { checkPrerequisites } from "./prerequisites.js";
import { overlayTemplates, type TemplateVars } from "./template.js";
import {
  seedDiscoveryArtifacts,
  buildDomainContextSection,
} from "./discovery.js";

export interface StepContext {
  targetDir: string;
  vars: TemplateVars;
  templateDir: string;
  seedDir: string;
  discoveryDir?: string;
  foundationPromptPath?: string;
}

const TOTAL_STEPS = 10;

function run(
  cmd: string,
  opts?: { cwd?: string; stdio?: "inherit" | "pipe" }
): string {
  return execSync(cmd, {
    cwd: opts?.cwd,
    encoding: "utf-8",
    stdio: opts?.stdio === "inherit" ? "inherit" : ["pipe", "pipe", "pipe"],
  });
}

// Step 1: Validate prerequisites
export async function step1CheckPrerequisites(
  _ctx: StepContext
): Promise<void> {
  log.step(1, TOTAL_STEPS, "Checking prerequisites...");
  checkPrerequisites();
  log.success("All prerequisites satisfied");
}

// Step 2: Generate Phoenix umbrella
export async function step2GeneratePhoenix(ctx: StepContext): Promise<void> {
  log.step(2, TOTAL_STEPS, "Creating Phoenix umbrella project...");

  const parentDir = path.dirname(ctx.targetDir);
  const dirName = path.basename(ctx.targetDir);

  // --install accepts the "Fetch and install dependencies?" prompt up front
  // so `pns init` runs end-to-end without blocking on TTY input.
  run(
    `mix phx.new ${ctx.vars.__OTP_APP__} --umbrella --database postgres --install`,
    { cwd: parentDir, stdio: "inherit" }
  );

  // phx.new --umbrella creates `<otp_app>_umbrella/`, not `<otp_app>/`
  const generatedDir = path.join(parentDir, `${ctx.vars.__OTP_APP__}_umbrella`);
  if (!fs.existsSync(generatedDir)) {
    throw new Error(
      `Phoenix generator did not create expected directory: ${generatedDir}`
    );
  }
  if (generatedDir !== ctx.targetDir) {
    fs.renameSync(generatedDir, ctx.targetDir);
  }

  log.success(`Phoenix umbrella created at ${dirName}`);
}

// Step 3: Initialize GSD
export async function step3InitGsd(ctx: StepContext): Promise<void> {
  log.step(3, TOTAL_STEPS, "Initializing Get Shit Done SDK...");
  run("npx @opengsd/get-shit-done-redux@latest", { cwd: ctx.targetDir, stdio: "inherit" });
  log.success("GSD initialized");
}

// Step 4: Initialize Accrete
export async function step4InitAccrete(ctx: StepContext): Promise<void> {
  log.step(4, TOTAL_STEPS, "Initializing Accrete decision records...");
  // accrete is not published to npm — the registry name is a stale placeholder.
  // Pull the CLI from the canonical GitHub source instead.
  run("npx -y github:appunite/accrete init", {
    cwd: ctx.targetDir,
    stdio: "inherit",
  });
  log.success("Accrete initialized");
}

// Step 5: Install community skills
export async function step5InstallSkills(ctx: StepContext): Promise<void> {
  log.step(5, TOTAL_STEPS, "Installing community skills...");
  run("npx skills init", { cwd: ctx.targetDir, stdio: "inherit" });

  const skills = [
    "https://github.com/softaworks/agent-toolkit --skill react-dev",
    "https://github.com/vinnie357/claude-skills --skill phoenix-framework",
    "https://github.com/sickn33/antigravity-awesome-skills --skill elixir-pro",
  ];

  // -y skips the interactive agent picker. Without it, non-TTY invocations
  // (CI, smoke tests) silently fall through without installing anything.
  for (const skill of skills) {
    run(`npx skills add ${skill} -y`, { cwd: ctx.targetDir, stdio: "inherit" });
    log.success(`Installed skill: ${skill.split(" --skill ")[1]}`);
  }
}

// Files at the umbrella root that the harness owns. Phoenix 1.8+ ships its
// own AGENTS.md; the overlay's "skip if exists" rule would leave Phoenix's
// generic version in place and drop our task-routing harness on the floor.
// Remove them before overlay so step 6 can plant the harness contract.
const HARNESS_OWNED_ROOT_FILES = ["AGENTS.md", "CLAUDE.md", "QUICKSTART.md"];

// Step 6: Overlay Process Native harness
export async function step6OverlayHarness(ctx: StepContext): Promise<void> {
  log.step(6, TOTAL_STEPS, "Overlaying Process Native harness...");

  for (const name of HARNESS_OWNED_ROOT_FILES) {
    const upstream = path.join(ctx.targetDir, name);
    if (fs.existsSync(upstream)) {
      fs.rmSync(upstream);
      log.info(`Replacing upstream ${name} with harness version`);
    }
  }

  overlayTemplates(ctx.templateDir, ctx.targetDir, ctx.vars);

  // Copy seed files to .planning/
  const stateTemplate = path.join(ctx.seedDir, "state-template.md");
  const configJson = path.join(ctx.seedDir, "config.json");
  const planningDir = path.join(ctx.targetDir, ".planning");

  fs.mkdirSync(planningDir, { recursive: true });

  if (fs.existsSync(stateTemplate)) {
    let content = fs.readFileSync(stateTemplate, "utf-8");
    for (const [key, value] of Object.entries(ctx.vars)) {
      content = content.replaceAll(key, value);
    }
    fs.writeFileSync(path.join(planningDir, "STATE.md"), content);
  }

  if (fs.existsSync(configJson)) {
    fs.copyFileSync(configJson, path.join(planningDir, "config.json"));
  }

  log.success("Process Native harness overlaid");
}

// Step 7: Seed discovery artifacts (optional) + foundation prompt placement
export async function step7SeedDiscovery(ctx: StepContext): Promise<void> {
  log.step(7, TOTAL_STEPS, "Seeding discovery artifacts...");

  let seededCount = 0;
  let domainSection = "";

  if (ctx.discoveryDir) {
    if (!fs.existsSync(ctx.discoveryDir)) {
      log.warn(`Discovery directory not found: ${ctx.discoveryDir}`);
    } else {
      const seeded = seedDiscoveryArtifacts(ctx.discoveryDir, ctx.targetDir);
      seededCount = seeded.length;
      domainSection = buildDomainContextSection(seeded);
    }
  }

  // Resolve source of the foundation prompt: custom override or starter default.
  let sourcePath: string;
  let sourceLabel: string;
  if (ctx.foundationPromptPath) {
    if (!fs.existsSync(ctx.foundationPromptPath)) {
      throw new Error(
        `--foundation-prompt path not found: ${ctx.foundationPromptPath}`
      );
    }
    sourcePath = ctx.foundationPromptPath;
    sourceLabel = "custom";
  } else {
    sourcePath = path.join(ctx.seedDir, "foundation-prompt.md");
    sourceLabel = "default";
  }

  if (fs.existsSync(sourcePath)) {
    const content = fs.readFileSync(sourcePath, "utf-8");
    const enriched = domainSection ? content + domainSection : content;
    const destPath = path.join(ctx.targetDir, ".planning", "foundation-prompt.md");
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, enriched);
    log.success(
      domainSection
        ? `Wrote enriched ${sourceLabel} foundation prompt to .planning/foundation-prompt.md`
        : `Wrote ${sourceLabel} foundation prompt to .planning/foundation-prompt.md`
    );

    // Legacy: also mirror discovery enrichment back into the starter's seed
    // file so existing smoke tests reading SMOKE_FOUNDATION_AFTER keep passing.
    if (domainSection && !ctx.foundationPromptPath) {
      const existing = fs.readFileSync(sourcePath, "utf-8");
      fs.writeFileSync(sourcePath, existing + domainSection);
    }
  }

  if (ctx.discoveryDir) {
    log.success(`Seeded ${seededCount} discovery artifact(s)`);
  }
}

// Step 8: Initialize GSD SDK
export async function step8InitGsdSdk(ctx: StepContext): Promise<void> {
  log.step(8, TOTAL_STEPS, "Wiring GSD SDK...");

  const gsdDir = path.join(ctx.targetDir, ".claude", "get-shit-done");
  if (fs.existsSync(gsdDir)) {
    log.success("GSD SDK already wired");
  } else {
    log.info("GSD SDK will be configured during first gsd-sdk init run");
  }
}

// Step 9: Standardize on Bun
export async function step9StandardizeBun(ctx: StepContext): Promise<void> {
  log.step(9, TOTAL_STEPS, "Standardizing on Bun...");

  const assetsDir = path.join(
    ctx.targetDir,
    "apps",
    ctx.vars.__OTP_APP_WEB__,
    "assets"
  );

  if (!fs.existsSync(assetsDir)) {
    log.warn(
      `Assets directory not found at ${assetsDir}, skipping bun install`
    );
    return;
  }

  // Phoenix 1.7+ ships assets/ without a package.json — esbuild/tailwind are
  // managed via Hex packages instead of npm. Nothing for Bun to install.
  const pkgJson = path.join(assetsDir, "package.json");
  if (!fs.existsSync(pkgJson)) {
    log.info("No assets/package.json (Phoenix 1.7+ default), skipping bun install");
    return;
  }

  const lockFile = path.join(assetsDir, "package-lock.json");
  if (fs.existsSync(lockFile)) {
    fs.unlinkSync(lockFile);
    log.info("Removed package-lock.json in favor of bun.lockb");
  }
  run("bun install", { cwd: assetsDir, stdio: "inherit" });
  log.success("Bun install completed in assets directory");
}

// Step 10: Initial git commit
export async function step10GitCommit(ctx: StepContext): Promise<void> {
  log.step(10, TOTAL_STEPS, "Creating initial git commit...");

  const gitDir = path.join(ctx.targetDir, ".git");
  if (!fs.existsSync(gitDir)) {
    run("git init", { cwd: ctx.targetDir });
    log.info("Initialized git repository");
  }

  run("git add -A", { cwd: ctx.targetDir });
  run('git commit -m "chore: bootstrap Process Native project via pns init"', {
    cwd: ctx.targetDir,
  });

  log.success("Initial commit created");
}

export const ALL_STEPS = [
  step1CheckPrerequisites,
  step2GeneratePhoenix,
  step3InitGsd,
  step4InitAccrete,
  step5InstallSkills,
  step6OverlayHarness,
  step7SeedDiscovery,
  step8InitGsdSdk,
  step9StandardizeBun,
  step10GitCommit,
];
