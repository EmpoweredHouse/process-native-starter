import { Command } from "commander";
import * as path from "node:path";
import { runValidation } from "../lib/validate.js";
import { findRepoRoot } from "../lib/paths.js";

export function registerValidateCommand(program: Command): void {
  program
    .command("validate")
    .description("Validate AI harness structure in current project")
    .option(
      "--fix",
      "Backfill missing per-app templates (.ai/pns/templates/app/) from the pns bundle"
    )
    .option("--root <path>", "Project root directory")
    .action((opts) => {
      const start = opts.root ? path.resolve(opts.root) : process.cwd();
      // Auto-detect the project root by walking up for a `.ai/` directory.
      const root = findRepoRoot(start) ?? start;

      const exitCode = runValidation(root, opts.fix ?? false);
      process.exit(exitCode);
    });
}
