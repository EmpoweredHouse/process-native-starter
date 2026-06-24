# src/AGENTS.md

Scoped guide for editing the `pns` CLI itself.

## Layout

- `index.ts` — Commander entry point. Registers `init`, `validate`, and `app`.
- `commands/init.ts` — argument parsing, builds `TemplateVars`, walks `ALL_STEPS`.
- `commands/validate.ts` — resolves repo root via `findRepoRoot`, then runs `lib/validate.ts`.
- `commands/app.ts` — `pns app add <name>`: plants a new umbrella app's `AGENTS.md`/`CLAUDE.md` from the project's own `.ai/pns/templates/app/<kind>/` and registers it in the root AGENTS.md (Task Router + Umbrella Map rows). Skip-if-exists; never touches existing apps.
- `lib/steps.ts` — the 10-step bootstrap pipeline (`ALL_STEPS` array, executed in order).
- `lib/template.ts` — `overlayTemplates` recursive walker + `__KEY__` substitution.
- `lib/paths.ts` — shared `findRepoRoot` (walk up for `.ai/`), `findStarterRoot` (walk up for `src/templates`+`seed`), `snakeToPascal`.
- `lib/agents-md.ts` — idempotent root-AGENTS.md editing: `insertTableRow`, `umbrellaMapSection`.
- `lib/discovery.ts` — Phase 2 artifact seeding into `.ai/reference/`.
- `lib/prerequisites.ts` — tool version checks (step 1).
- `lib/validate.ts` — harness structure validator, 7 passes. Passes 1-5: `@` references, disclosure chains, AGENTS.md/CLAUDE.md structure, lessons.md. Pass 6: `.ai/pns/templates/app/{backend,web}/` exist (backfilled from the bundle under `--fix`). Pass 7: every `apps/*` with a `mix.exs` carries a harness and is listed in the root Umbrella Map.
- `lib/log.ts` — chalk-coloured output helpers (`log.step`, `log.success`, etc.).
- `templates/` — files overlaid into generated projects. **Excluded from tsconfig.** Treated as opaque text/binary by `overlayTemplates`. Includes `.ai/pns/templates/app/{backend,web}/` — the per-app harness templates seeded into every project; **two-tier placeholders**: project-wide values stay `__KEY__` (resolved at init), the new app's own identity uses `{{OTP_APP}}`/`{{MODULE_NAME}}` (kept out of `TemplateVars` so the overlay leaves them for `pns app add`).

## The 10-step pipeline (`lib/steps.ts`)

Steps 1-5 shell out to upstream tools and **must not be reordered**:

1. `step1CheckPrerequisites` — fail fast if `elixir`, `mix`, `bun`, `node`, `git`, `psql` missing.
2. `step2GeneratePhoenix` — `mix phx.new --umbrella --database postgres --install`. **Quirk:** generator creates `<otp_app>_umbrella/`, step renames to `targetDir`. The `--install` flag is intentional — accepts the deps prompt up front so the run doesn't block on TTY.
3. `step3InitGsd` — `npx @opengsd/get-shit-done-redux@latest`.
4. `step4InitAccrete` — `npx -y github:appunite/accrete init`. **Pulled from GitHub, not npm** — the npm name is a stale placeholder.
5. `step5InstallSkills` — `npx skills init` then `npx skills add <repo> --skill <name> -y` for each. **The `-y` is load-bearing** — without it, non-TTY invocations (CI, smoke) silently no-op.
6. `step6OverlayHarness` — calls `overlayTemplates(templateDir, targetDir, vars)` then copies `seed/state-template.md` (with var substitution) and `seed/config.json` to `<target>/.planning/`.
7. `step7SeedDiscovery` — optional. If `--discovery-dir` given, copies artifacts into `<target>/.ai/reference/` AND **appends domain context to `seed/foundation-prompt.md` in the starter repo itself** (smoke snapshots and restores this).
8. `step8InitGsdSdk` — currently a no-op marker; GSD SDK config happens on first `gsd-sdk init`.
9. `step9StandardizeBun` — runs `bun install` in `apps/<otp_app>_web/assets/` if a `package.json` exists. Phoenix 1.7+ ships assets without `package.json` (esbuild/tailwind via Hex), so this typically skips.
10. `step10GitCommit` — `git init` (if needed), `git add -A`, commit.

**Adding a step:** append to `ALL_STEPS` and bump `TOTAL_STEPS`. Each step receives the same `StepContext` (`targetDir`, `vars`, `templateDir`, `seedDir`, `discoveryDir?`).

## Overlay rules (`lib/template.ts`)

- **Never overwrite.** `if (fs.existsSync(destPath)) { log.info("Skipping..."); continue; }`. This is the contract that lets templates layer onto upstream output.
- **Substitution applies to file contents AND filenames/dirnames** — naive `String.replaceAll` over `__KEY__`. So a template path like `apps/__OTP_APP__/lib/foo.ex` resolves correctly.
- **Binary files** (extensions in `BINARY_EXTENSIONS`) are copied without substitution.
- **Don't change a Phoenix-generated file via `templates/`** — it'll be skipped because it already exists. Patch it in a step instead.

## Template variables — keep these in sync

`TemplateVars` in [src/lib/template.ts](lib/template.ts) and `PLACEHOLDER_KEYS` in [tests/e2e/lib/constants.ts](../tests/e2e/lib/constants.ts) must list the same keys. The validate-no-placeholder-leaks test relies on this.

User-supplied keys come from `commands/init.ts` flags. Derived keys (`__OTP_APP_WEB__`, `__MODULE_NAME_WEB__`, `__ASSETS_DIR__`, `__DATE__`) are computed in `init.ts` — not flags.

## `templates/` — what goes there

Files that should be overlaid onto **every** generated project, regardless of upstream tooling:

- `AGENTS.md`, `CLAUDE.md`, `QUICKSTART.md` — the harness.
- `coveralls.json` — coverage config.
- `e2e/` — Playwright skeleton with `package.json`, `playwright.config.ts`, `tests/`.
- `scripts/` — `check-decisions.sh`, `check-deps.sh` for CI gates.

These are **not** part of the TypeScript build. tsconfig excludes them. Treat them as opaque overlay payload.

## Build / typecheck / test

```bash
bun run build        # bun build src/index.ts --outdir dist --target node
bun run dev -- init … # run from source, no rebuild needed
```

No standalone lint. Strict-mode `tsc` is implicit via `bun build`. The eval suite (`tests/e2e/`) is the only test layer; it runs against bootstrapped projects in `$SMOKE_DIR`, not against `src/`.

To debug a single bootstrap step, run `bun run dev -- init` against a temp dir and inspect the result.
