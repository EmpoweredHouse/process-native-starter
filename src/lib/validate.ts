import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import chalk from "chalk";
import { findStarterRoot, snakeToPascal } from "./paths.js";
import { umbrellaMapSection } from "./agents-md.js";

interface ValidationState {
  errors: number;
  warnings: number;
  checks: number;
}

const EXCLUDED_DIRS = ["node_modules", "deps", "_build", ".agents", "dist"];
// `.ai/pns/templates` holds pns-managed per-app templates that intentionally
// retain `{{…}}` generator tokens — they are not project harness files and
// must not be subjected to the generated-project structure checks.
const EXCLUDED_PATHS = [
  "docs/Process Native Software Blueprint",
  ".ai/pns/templates",
];

// The per-app harness templates every generated project must carry.
const APP_TEMPLATE_KINDS = ["backend", "web"] as const;
const APP_TEMPLATE_FILES = ["AGENTS.md", "CLAUDE.md"] as const;

function shouldExclude(filePath: string): boolean {
  for (const dir of EXCLUDED_DIRS) {
    if (filePath.includes(`/${dir}/`) || filePath.startsWith(`${dir}/`)) {
      return true;
    }
  }
  for (const p of EXCLUDED_PATHS) {
    if (filePath.includes(p)) return true;
  }
  return false;
}

function findFiles(
  rootDir: string,
  pattern: RegExp,
  results: string[] = []
): string[] {
  if (!fs.existsSync(rootDir)) return results;

  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    if (EXCLUDED_DIRS.includes(entry.name)) continue;
    if (entry.isDirectory()) {
      findFiles(fullPath, pattern, results);
    } else if (entry.isFile() && pattern.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function findHarnessFiles(repoRoot: string): string[] {
  const agentsFiles = findFiles(repoRoot, /^AGENTS\.md$/);
  const claudeFiles = findFiles(repoRoot, /^CLAUDE\.md$/);
  return [...agentsFiles, ...claudeFiles].filter(
    (f) => !shouldExclude(path.relative(repoRoot, f))
  );
}

// Pass 1: Validate @ reference resolution
function pass1AtReferences(repoRoot: string, state: ValidationState): void {
  console.log(chalk.blue("[1/7] Validating @ references..."));

  const files = findHarnessFiles(repoRoot);
  const atRefPattern = /@([A-Za-z0-9_/.\-]+\.md)/g;

  for (const file of files) {
    const content = fs.readFileSync(file, "utf-8");
    const dir = path.dirname(file);
    const regex = new RegExp(atRefPattern.source, atRefPattern.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(content)) !== null) {
      state.checks++;
      const refFile = match[1];
      const relativePath = path.join(dir, refFile);
      const rootPath = path.join(repoRoot, refFile);

      if (!fs.existsSync(relativePath) && !fs.existsSync(rootPath)) {
        const relativeFile = path.relative(repoRoot, file);
        console.error(
          chalk.red(
            `  [error] Broken @ reference in ${relativeFile}: @${refFile}`
          )
        );
        state.errors++;
      }
    }
  }
  console.log();
}

// Pass 2: Validate progressive disclosure chains
function pass2ProgressiveDisclosure(
  repoRoot: string,
  state: ValidationState
): void {
  console.log(chalk.blue("[2/7] Validating progressive disclosure chains..."));

  const chains = [
    { file: ".ai/CLAUDE.md", name: "AI Harness Entry" },
    { file: ".ai/AGENTS.md", name: "AI Harness Guide" },
    { file: ".ai/reference/AGENTS.md", name: "Reference Overview" },
    { file: ".ai/reference/domain/AGENTS.md", name: "Domain Knowledge" },
    { file: ".ai/reference/design/AGENTS.md", name: "Design System" },
    { file: ".ai/reference/tech/AGENTS.md", name: "Technical Docs" },
    { file: "CLAUDE.md", name: "Root Entry" },
    { file: "AGENTS.md", name: "Root Task Router" },
  ];

  for (const chain of chains) {
    state.checks++;
    const fullPath = path.join(repoRoot, chain.file);

    if (!fs.existsSync(fullPath)) {
      console.error(
        chalk.red(
          `  [error] Progressive disclosure chain '${chain.name}' broken: ${chain.file} missing`
        )
      );
      state.errors++;
      continue;
    }

    const content = fs.readFileSync(fullPath, "utf-8");
    const hasAtRefs = /^@/m.test(content);

    if (!hasAtRefs) {
      const lineCount = content.split("\n").length;
      if (lineCount < 10) {
        console.log(
          chalk.yellow(
            `  [warn] Terminal disclosure file ${chain.file} seems incomplete (only ${lineCount} lines)`
          )
        );
        state.warnings++;
      }
    }
  }
  console.log();
}

// Pass 3: Validate AGENTS.md structure consistency
function pass3AgentsStructure(repoRoot: string, state: ValidationState): void {
  console.log(chalk.blue("[3/7] Validating AGENTS.md structure..."));

  const agentsFiles = findFiles(repoRoot, /^AGENTS\.md$/).filter(
    (f) => !shouldExclude(path.relative(repoRoot, f))
  );

  for (const file of agentsFiles) {
    state.checks++;
    const relPath = path.relative(repoRoot, file);
    const content = fs.readFileSync(file, "utf-8");

    if (relPath === "AGENTS.md") {
      if (!content.includes("## Task Router")) {
        console.log(
          chalk.yellow(
            "  [warn] Root AGENTS.md missing '## Task Router' section"
          )
        );
        state.warnings++;
      }
      continue;
    }

    if (/^apps\/[^/]+\/AGENTS\.md$/.test(relPath)) continue;
    if (relPath === ".ai/AGENTS.md") continue;

    if (/^\.ai\/reference\/[^/]+\/AGENTS\.md$/.test(relPath)) {
      if (!content.includes("## When to Use")) {
        console.log(
          chalk.yellow(`  [warn] ${relPath} missing '## When to Use' section`)
        );
        state.warnings++;
      }
      if (!content.includes("## Documents")) {
        console.log(
          chalk.yellow(`  [warn] ${relPath} missing '## Documents' section`)
        );
        state.warnings++;
      }
    }
  }
  console.log();
}

// Pass 4: Validate CLAUDE.md delegation pattern
function pass4ClaudeDelegation(repoRoot: string, state: ValidationState): void {
  console.log(chalk.blue("[4/7] Validating CLAUDE.md delegation pattern..."));

  const claudeFiles = findFiles(repoRoot, /^CLAUDE\.md$/).filter(
    (f) => !shouldExclude(path.relative(repoRoot, f))
  );

  for (const file of claudeFiles) {
    state.checks++;
    const relPath = path.relative(repoRoot, file);
    const content = fs.readFileSync(file, "utf-8");
    const lineCount = content.split("\n").filter((l) => l.trim()).length;

    if (lineCount > 5) {
      console.log(
        chalk.yellow(
          `  [warn] ${relPath} has ${lineCount} non-empty lines (should be minimal delegation)`
        )
      );
      state.warnings++;
    }

    const hasAgentsRef =
      /@(\.\.\/(\.\.\/)?)AGENTS\.md/.test(content) ||
      /@AGENTS\.md/.test(content);
    if (!hasAgentsRef) {
      console.error(
        chalk.red(
          `  [error] ${relPath} missing @AGENTS.md delegation reference`
        )
      );
      state.errors++;
    }
  }
  console.log();
}

// Pass 5: Validate lessons.md structure
function pass5LessonsStructure(repoRoot: string, state: ValidationState): void {
  console.log(chalk.blue("[5/7] Validating lessons.md structure..."));

  const lessonsPath = path.join(repoRoot, ".ai", "lessons.md");

  if (!fs.existsSync(lessonsPath)) {
    console.error(chalk.red("  [error] .ai/lessons.md not found"));
    state.errors++;
    console.log();
    return;
  }

  state.checks++;
  const content = fs.readFileSync(lessonsPath, "utf-8");

  const hasContext = /^\*\*Context\*\*:/m.test(content);
  const hasProblems = /^\*\*Problem\*\*:/m.test(content);
  const hasRule = /^\*\*Rule\*\*:/m.test(content);
  const hasAppliesTo = /^\*\*Applies to\*\*:/m.test(content);

  if (!hasContext || !hasProblems || !hasRule || !hasAppliesTo) {
    console.log(
      chalk.yellow(
        "  [warn] .ai/lessons.md lessons may not follow Context/Problem/Rule/Applies-to structure"
      )
    );
    state.warnings++;
  } else {
    const contextCount = (content.match(/^\*\*Context\*\*:/gm) || []).length;
    console.log(
      chalk.green(
        `  [ok] Found ${contextCount} lesson(s) with proper structure`
      )
    );
  }
  console.log();
}

// Best-effort reconstruction of the project-wide template vars from a
// generated project, used only when backfilling per-app templates under
// `--fix`. Defensive: never throws, falls back to sensible defaults.
function deriveProjectVars(repoRoot: string): Record<string, string> {
  const appsDir = path.join(repoRoot, "apps");
  let appNames: string[] = [];
  try {
    appNames = fs
      .readdirSync(appsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !EXCLUDED_DIRS.includes(e.name))
      .map((e) => e.name);
  } catch {
    // no apps/ dir
  }

  const isWeb = (name: string): boolean => {
    if (name.endsWith("_web")) return true;
    if (fs.existsSync(path.join(appsDir, name, "assets"))) return true;
    const mixExs = path.join(appsDir, name, "mix.exs");
    try {
      if (fs.readFileSync(mixExs, "utf-8").includes("phoenix_live_view")) return true;
    } catch {
      // ignore
    }
    return false;
  };

  const webApp = appNames.find(isWeb) ?? "";
  const backendApp = appNames.find((n) => n !== webApp && !isWeb(n)) ?? "";

  // Parse product/client identity from the root AGENTS.md header lines.
  let product = "";
  let client = "";
  try {
    const root = fs.readFileSync(path.join(repoRoot, "AGENTS.md"), "utf-8");
    const titleMatch = root.match(/^#\s+(.+?)\s+—\s+Agent Guide/m);
    if (titleMatch) product = titleMatch[1].trim();
    const clientMatch = root.match(/platform for\s+(.+?)\.\s*$/m);
    if (clientMatch) client = clientMatch[1].trim();
  } catch {
    // ignore
  }

  const otpApp = backendApp || (webApp ? webApp.replace(/_web$/, "") : "app");
  const otpAppWeb = webApp || `${otpApp}_web`;

  return {
    __OTP_APP__: otpApp,
    __OTP_APP_WEB__: otpAppWeb,
    __MODULE_NAME__: snakeToPascal(otpApp),
    __MODULE_NAME_WEB__: snakeToPascal(otpAppWeb),
    __PRODUCT_NAME__: product || snakeToPascal(otpApp),
    __CLIENT_NAME__: client || product || snakeToPascal(otpApp),
    __PROJECT_SLUG__: path.basename(repoRoot),
    __DEFAULT_LOCALE__: "en",
    __ASSETS_DIR__: `apps/${otpAppWeb}/assets`,
    __DATE__: "",
  };
}

// Backfill the per-app templates from the pns bundle, substituting the
// project-wide `__KEY__` values and preserving the `{{…}}` generator tokens.
// Returns the list of files written, or throws if the bundle can't be found.
function backfillAppTemplates(repoRoot: string, missing: string[]): string[] {
  const starterRoot = findStarterRoot(fileURLToPath(import.meta.url));
  const bundleDir = path.join(
    starterRoot,
    "src",
    "templates",
    ".ai",
    "pns",
    "templates",
    "app"
  );
  const vars = deriveProjectVars(repoRoot);
  const written: string[] = [];

  for (const rel of missing) {
    const src = path.join(bundleDir, rel);
    if (!fs.existsSync(src)) continue;
    let content = fs.readFileSync(src, "utf-8");
    for (const [key, value] of Object.entries(vars)) {
      content = content.replaceAll(key, value);
    }
    const dest = path.join(repoRoot, ".ai", "pns", "templates", "app", rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content);
    written.push(rel);
  }
  return written;
}

// Pass 6: Ensure the per-app harness templates exist (backfill under --fix).
function pass6AppTemplates(
  repoRoot: string,
  state: ValidationState,
  fixMode: boolean
): void {
  console.log(chalk.blue("[6/7] Validating per-app harness templates..."));

  const baseDir = path.join(repoRoot, ".ai", "pns", "templates", "app");
  const required: string[] = [];
  for (const kind of APP_TEMPLATE_KINDS) {
    for (const file of APP_TEMPLATE_FILES) {
      required.push(path.join(kind, file));
    }
  }

  let missing = required.filter((rel) => !fs.existsSync(path.join(baseDir, rel)));
  state.checks++;

  if (missing.length === 0) {
    console.log(chalk.green("  [ok] .ai/pns/templates/app/{backend,web}/ present"));
    console.log();
    return;
  }

  if (fixMode) {
    try {
      const written = backfillAppTemplates(repoRoot, missing);
      for (const rel of written) {
        console.log(chalk.green(`  [fixed] backfilled .ai/pns/templates/app/${rel}`));
      }
      missing = required.filter((rel) => !fs.existsSync(path.join(baseDir, rel)));
    } catch (err) {
      console.error(
        chalk.red(
          `  [error] --fix could not backfill templates: ${
            err instanceof Error ? err.message : String(err)
          }`
        )
      );
    }
  }

  for (const rel of missing) {
    console.error(
      chalk.red(`  [error] Missing per-app template: .ai/pns/templates/app/${rel}`)
    );
    state.errors++;
  }
  if (missing.length > 0 && !fixMode) {
    console.log(
      chalk.yellow("  [hint] Run 'pns validate --fix' to backfill from the pns bundle")
    );
  }
  console.log();
}

// Pass 7: Ensure every umbrella app carries a harness and is listed in the map.
function pass7AppsHarness(repoRoot: string, state: ValidationState): void {
  console.log(chalk.blue("[7/7] Validating umbrella apps carry the harness..."));

  const appsDir = path.join(repoRoot, "apps");
  if (!fs.existsSync(appsDir)) {
    console.log(chalk.green("  [ok] no apps/ directory"));
    console.log();
    return;
  }

  const rootAgentsPath = path.join(repoRoot, "AGENTS.md");
  const mapSection = fs.existsSync(rootAgentsPath)
    ? umbrellaMapSection(fs.readFileSync(rootAgentsPath, "utf-8"))
    : null;

  const entries = fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !EXCLUDED_DIRS.includes(e.name));

  for (const entry of entries) {
    const appPath = path.join(appsDir, entry.name);
    // Only treat a directory as an umbrella app if it carries a mix.exs.
    if (!fs.existsSync(path.join(appPath, "mix.exs"))) continue;

    state.checks++;

    for (const file of ["AGENTS.md", "CLAUDE.md"]) {
      if (!fs.existsSync(path.join(appPath, file))) {
        console.error(
          chalk.red(
            `  [error] apps/${entry.name}/ is missing ${file} — run 'pns app add ${entry.name}'`
          )
        );
        state.errors++;
      }
    }

    if (mapSection && !mapSection.includes(`apps/${entry.name}/`)) {
      console.error(
        chalk.red(
          `  [error] apps/${entry.name}/ is not listed in the root AGENTS.md Umbrella Map`
        )
      );
      state.errors++;
    }
  }
  console.log();
}

export function runValidation(repoRoot: string, fixMode: boolean): number {
  console.log(chalk.bold.blue("=== AI Harness Structure Validation ===\n"));

  const state: ValidationState = { errors: 0, warnings: 0, checks: 0 };

  pass1AtReferences(repoRoot, state);
  pass2ProgressiveDisclosure(repoRoot, state);
  pass3AgentsStructure(repoRoot, state);
  pass4ClaudeDelegation(repoRoot, state);
  pass5LessonsStructure(repoRoot, state);
  pass6AppTemplates(repoRoot, state, fixMode);
  pass7AppsHarness(repoRoot, state);

  console.log(chalk.bold.blue("=== Validation Summary ==="));
  console.log(`Checks performed: ${state.checks}`);
  console.log(`Errors: ${chalk.red(String(state.errors))}`);
  console.log(`Warnings: ${chalk.yellow(String(state.warnings))}`);
  console.log();

  if (state.errors === 0 && state.warnings === 0) {
    console.log(chalk.green("  [ok] All harness validation checks passed!"));
    return 0;
  } else if (state.errors === 0) {
    console.log(
      chalk.yellow(
        "Validation passed with warnings. Consider addressing them."
      )
    );
    return 0;
  } else {
    console.error(
      chalk.red(
        `Validation failed with ${state.errors} error(s). Fix errors before committing.`
      )
    );
    return 1;
  }
}
