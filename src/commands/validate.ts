import { Command } from "commander";
import * as path from "node:path";
import * as fs from "node:fs";
import { runValidation } from "../lib/validate.js";

export function registerValidateCommand(program: Command): void {
  program
    .command("validate")
    .description("Validate AI harness structure in current project")
    .option("--fix", "Attempt to fix common issues (not yet implemented)")
    .option("--root <path>", "Project root directory")
    .action((opts) => {
      let root = opts.root ? path.resolve(opts.root) : process.cwd();

      // Auto-detect repo root by looking for .ai/ directory
      if (!fs.existsSync(path.join(root, ".ai"))) {
        let current = root;
        while (current !== path.dirname(current)) {
          if (fs.existsSync(path.join(current, ".ai"))) {
            root = current;
            break;
          }
          current = path.dirname(current);
        }
      }

      const exitCode = runValidation(root, opts.fix ?? false);
      process.exit(exitCode);
    });
}
