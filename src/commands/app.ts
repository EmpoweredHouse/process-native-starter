import { Command } from "commander";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { log } from "../lib/log.js";
import { findRepoRoot, snakeToPascal } from "../lib/paths.js";
import { insertTableRow } from "../lib/agents-md.js";

type AppKind = "backend" | "web";

/** Per-kind metadata used to fill the root AGENTS.md Umbrella Map row. */
const KIND_META: Record<AppKind, { tech: string; purpose: string }> = {
  backend: {
    tech: "Elixir, Phoenix, Ecto, PostgreSQL",
    purpose: "Business logic, contexts, schemas",
  },
  web: {
    tech: "Phoenix LiveView, LiveReact, React, Vite, TypeScript, Tailwind v4, ShadCN",
    purpose: "Web interface, LiveViews, React components",
  },
};

/**
 * Auto-detect the app kind from the app directory: a `web` app carries an
 * `assets/` directory or a `phoenix_live_view` dependency; everything else is
 * treated as `backend`.
 */
function detectKind(appDir: string): AppKind {
  if (fs.existsSync(path.join(appDir, "assets"))) return "web";
  const mixExs = path.join(appDir, "mix.exs");
  if (fs.existsSync(mixExs)) {
    const content = fs.readFileSync(mixExs, "utf-8");
    if (content.includes("phoenix_live_view")) return "web";
  }
  return "backend";
}

/** Substitute the generator tokens for the new app's own identity. */
function renderTemplate(content: string, otpApp: string, moduleName: string): string {
  return content
    .replaceAll("{{MODULE_NAME}}", moduleName)
    .replaceAll("{{OTP_APP}}", otpApp);
}

function validateAppName(name: string): void {
  if (!/^[a-z][a-z0-9_]*$/.test(name)) {
    throw new Error(
      `Invalid app name '${name}'. Use lower-case letters, numbers, and underscores, ` +
        "starting with a letter."
    );
  }
}

function scaffoldApp(
  repoRoot: string,
  name: string,
  kind: AppKind,
  moduleName: string
): void {
  log.info(`Scaffolding apps/${name} via mix (--scaffold)...`);
  const task = kind === "web" ? "phx.new.web" : "new";
  const args =
    kind === "web"
      ? [task, name, "--module", moduleName, "--no-install"]
      : [task, name, "--module", moduleName, "--sup"];

  // Both Mix's umbrella child generator and Phoenix's phx.new.web task expect
  // to run from the umbrella's apps directory.
  execFileSync("mix", args, {
    cwd: path.join(repoRoot, "apps"),
    stdio: "inherit",
  });
}

export function registerAppCommand(program: Command): void {
  const app = program
    .command("app")
    .description("Manage umbrella apps in a generated project");

  app
    .command("add <name>")
    .description(
      "Plant the per-app AGENTS.md/CLAUDE.md harness for a new umbrella app " +
        "and register it in the root AGENTS.md"
    )
    .option("--kind <kind>", "App kind: backend | web (auto-detected if omitted)")
    .option("--module <name>", "Elixir module name (derived from <name> if omitted)")
    .option("--scaffold", "Run `mix new`/`mix phx.new.web` to create the app first")
    .option("--root <path>", "Project root directory (auto-detected if omitted)")
    .action((name: string, opts) => {
      log.header(`pns app add ${name}`);

      try {
        validateAppName(name);
      } catch (err) {
        log.error(err instanceof Error ? err.message : String(err));
        process.exit(1);
      }

      if (opts.kind && opts.kind !== "backend" && opts.kind !== "web") {
        log.error(`Invalid app kind '${opts.kind}'. Use 'backend' or 'web'.`);
        process.exit(1);
      }

      const startDir = opts.root ? path.resolve(opts.root) : process.cwd();
      const repoRoot = findRepoRoot(startDir);
      if (!repoRoot) {
        log.error(
          `Not inside a generated project (no .ai/ found above ${startDir}). ` +
            `Run this from a project bootstrapped with 'pns init'.`
        );
        process.exit(1);
      }

      const appDir = path.join(repoRoot, "apps", name);
      const moduleName: string = opts.module ?? snakeToPascal(name);

      if (opts.scaffold && !fs.existsSync(appDir)) {
        const kindForScaffold: AppKind =
          opts.kind ?? (name.endsWith("_web") ? "web" : "backend");
        try {
          scaffoldApp(repoRoot, name, kindForScaffold, moduleName);
        } catch (err) {
          log.error(
            `--scaffold failed: ${err instanceof Error ? err.message : String(err)}`
          );
          if (kindForScaffold === "web") {
            log.info(
              "The web scaffold requires the Phoenix installer. If Mix reported " +
                "that 'phx.new.web' could not be found, run: " +
                "mix archive.install hex phx_new"
            );
          }
          process.exit(1);
        }
      }

      if (!fs.existsSync(appDir)) {
        log.error(
          `apps/${name}/ does not exist. Create it first (e.g. 'mix new apps/${name} --sup' ` +
            `or 'cd apps && mix phx.new.web ${name}'), or pass --scaffold.`
        );
        process.exit(1);
      }

      // Resolve kind and module name.
      const kind: AppKind =
        opts.kind === "backend" || opts.kind === "web"
          ? opts.kind
          : detectKind(appDir);
      log.info(`Kind: ${kind}`);
      log.info(`Module: ${moduleName}`);

      // Source: the project's own per-app templates (the single source of truth).
      const templateDir = path.join(
        repoRoot,
        ".ai",
        "pns",
        "templates",
        "app",
        kind
      );
      if (!fs.existsSync(templateDir)) {
        log.error(
          `Per-app template missing: .ai/pns/templates/app/${kind}/. ` +
            `Run 'pns validate --fix' to backfill it, then retry.`
        );
        process.exit(1);
      }

      // Plant AGENTS.md / CLAUDE.md — skip if exists (overlay contract).
      for (const file of ["AGENTS.md", "CLAUDE.md"]) {
        const dest = path.join(appDir, file);
        if (fs.existsSync(dest)) {
          log.info(`Skipping apps/${name}/${file} (exists)`);
          continue;
        }
        const src = path.join(templateDir, file);
        if (!fs.existsSync(src)) {
          log.error(`Template file missing: ${path.relative(repoRoot, src)}`);
          process.exit(1);
        }
        const rendered = renderTemplate(
          fs.readFileSync(src, "utf-8"),
          name,
          moduleName
        );
        fs.writeFileSync(dest, rendered);
        log.success(`Created apps/${name}/${file}`);
      }

      // Register the app in the root AGENTS.md Task Router + Umbrella Map.
      const rootAgents = path.join(repoRoot, "AGENTS.md");
      if (!fs.existsSync(rootAgents)) {
        log.warn("Root AGENTS.md not found — skipping router/map registration");
      } else {
        let content = fs.readFileSync(rootAgents, "utf-8");
        const before = content;

        const routerRow = `| Work in the \`${name}\` app (${kind}) | \`apps/${name}/AGENTS.md\` |`;
        content = insertTableRow(
          content,
          /^##\s+Task Router\b/,
          routerRow,
          `apps/${name}/AGENTS.md`
        );

        const meta = KIND_META[kind];
        const mapRow = `| **${name}** | \`apps/${name}/\` | ${meta.tech} | ${meta.purpose} |`;
        content = insertTableRow(
          content,
          /^##\s+Umbrella Map\b/,
          mapRow,
          `\`apps/${name}/\``
        );

        if (content !== before) {
          fs.writeFileSync(rootAgents, content);
          log.success("Registered app in root AGENTS.md (Task Router + Umbrella Map)");
        } else {
          log.info("Root AGENTS.md already lists this app — left unchanged");
        }
      }

      log.success(`App '${name}' harness ready`);
    });
}
