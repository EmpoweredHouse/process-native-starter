import { Command } from "commander";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { log } from "../lib/log.js";
import { ALL_STEPS, type StepContext } from "../lib/steps.js";
import type { TemplateVars } from "../lib/template.js";

function findStarterRoot(startDir: string): string {
  let dir = startDir;
  while (true) {
    if (fs.existsSync(path.join(dir, "src", "templates")) && fs.existsSync(path.join(dir, "seed"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error(`Could not locate starter root (no src/templates found above ${startDir})`);
    }
    dir = parent;
  }
}

export function registerInitCommand(program: Command): void {
  program
    .command("init")
    .description("Bootstrap a new Process Native project")
    .requiredOption("--project-slug <slug>", "Project slug (kebab-case)")
    .requiredOption("--otp-app <app>", "OTP application name (snake_case)")
    .requiredOption("--module-name <name>", "Elixir module name (PascalCase)")
    .requiredOption("--product-name <name>", "Product display name")
    .requiredOption("--client-name <name>", "Client/company name")
    .option("--default-locale <locale>", "Default locale", "pl")
    .option("--discovery-dir <path>", "Path to Phase 2 discovery deliverables")
    .option(
      "--foundation-prompt <path>",
      "Path to a custom foundation prompt (written to <target>/.planning/foundation-prompt.md)"
    )
    .option("--target-dir <path>", "Target directory (default: ./<project-slug>)")
    .action(async (opts) => {
      log.header("Process Native Starter — pns init");

      const targetDir = path.resolve(
        opts.targetDir ?? `./${opts.projectSlug}`
      );
      const starterRoot = findStarterRoot(
        path.dirname(fileURLToPath(import.meta.url))
      );

      const vars: TemplateVars = {
        __OTP_APP__: opts.otpApp,
        __OTP_APP_WEB__: `${opts.otpApp}_web`,
        __MODULE_NAME__: opts.moduleName,
        __MODULE_NAME_WEB__: `${opts.moduleName}Web`,
        __PRODUCT_NAME__: opts.productName,
        __CLIENT_NAME__: opts.clientName,
        __PROJECT_SLUG__: opts.projectSlug,
        __DEFAULT_LOCALE__: opts.defaultLocale,
        __ASSETS_DIR__: `apps/${opts.otpApp}_web/assets`,
        __DATE__: new Date().toISOString().split("T")[0],
      };

      log.info(`Project: ${opts.productName} (${opts.clientName})`);
      log.info(`OTP app: ${opts.otpApp}`);
      log.info(`Target: ${targetDir}`);
      log.blank();

      const ctx: StepContext = {
        targetDir,
        vars,
        templateDir: path.join(starterRoot, "src", "templates"),
        seedDir: path.join(starterRoot, "seed"),
        discoveryDir: opts.discoveryDir
          ? path.resolve(opts.discoveryDir)
          : undefined,
        foundationPromptPath: opts.foundationPrompt
          ? path.resolve(opts.foundationPrompt)
          : undefined,
      };

      try {
        for (const step of ALL_STEPS) {
          await step(ctx);
          log.blank();
        }

        log.header("Bootstrap complete!");
        log.info(`cd ${targetDir}`);
        const promptHint = ctx.foundationPromptPath
          ? ".planning/foundation-prompt.md"
          : "seed/foundation-prompt.md";
        log.info(`Next: run 'gsd-sdk init' with the foundation prompt from ${promptHint}`);
      } catch (err) {
        log.error(
          `Bootstrap failed: ${err instanceof Error ? err.message : String(err)}`
        );
        process.exit(1);
      }
    });
}
