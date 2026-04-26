import * as fs from "node:fs";
import * as path from "node:path";
import chalk from "chalk";

interface ValidationState {
  errors: number;
  warnings: number;
  checks: number;
}

const EXCLUDED_DIRS = ["node_modules", "deps", "_build", ".agents", "dist"];
const EXCLUDED_PATHS = ["docs/Process Native Software Blueprint"];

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
  console.log(chalk.blue("[1/5] Validating @ references..."));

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
  console.log(chalk.blue("[2/5] Validating progressive disclosure chains..."));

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
  console.log(chalk.blue("[3/5] Validating AGENTS.md structure..."));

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
  console.log(chalk.blue("[4/5] Validating CLAUDE.md delegation pattern..."));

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
  console.log(chalk.blue("[5/5] Validating lessons.md structure..."));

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

export function runValidation(repoRoot: string, fixMode: boolean): number {
  console.log(chalk.bold.blue("=== AI Harness Structure Validation ===\n"));

  if (fixMode) {
    console.log(chalk.yellow("  [warn] --fix mode is not yet implemented\n"));
  }

  const state: ValidationState = { errors: 0, warnings: 0, checks: 0 };

  pass1AtReferences(repoRoot, state);
  pass2ProgressiveDisclosure(repoRoot, state);
  pass3AgentsStructure(repoRoot, state);
  pass4ClaudeDelegation(repoRoot, state);
  pass5LessonsStructure(repoRoot, state);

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
