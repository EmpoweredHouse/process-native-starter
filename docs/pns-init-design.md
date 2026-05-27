# `pns init` — Bootstrap Pipeline Design

This document maps every step performed when running `pns init`, what each step
does to the target directory, and which source files implement the behavior.
It is intended as a reference for contributors changing the pipeline, or for
engineers debugging a bootstrap that produced unexpected output.

## Why this document exists

`pns init` is the only "productive" command in this repo — `pns validate` is a
read-only checker. The 10-step pipeline does several things that are not
self-evident from the source:

- It composes three independent upstream generators (`mix phx.new`,
  `get-shit-done-cc`, `accrete`) and then layers a project-local harness on
  top.
- The order is load-bearing: every step except #1 mutates `targetDir` in a way
  that subsequent steps depend on. Steps 1–5 in particular **must not be
  reordered** — see [src/AGENTS.md](../src/AGENTS.md).
- The overlay contract ("skip if exists") plus the harness-owned files
  exception (Phoenix 1.8+ ships its own `AGENTS.md`) is non-obvious enough
  that the source carries an inline explanation.

## High-level architecture

```
pns init --project-slug … --otp-app … --module-name … --product-name … --client-name …
   │
   ├─ commands/init.ts     → parse flags, derive TemplateVars, locate starter root
   │
   └─ lib/steps.ts         → ALL_STEPS executed in order, sharing one StepContext
        │
        ├─ 1. checkPrerequisites      (read-only, fails fast)
        ├─ 2. mix phx.new --umbrella  (creates targetDir)
        ├─ 3. npx @opengsd/get-shit-done-redux (writes .planning/)
        ├─ 4. npx accrete init        (writes Accrete config)
        ├─ 5. npx skills init/add     (installs community skills)
        ├─ 6. overlayTemplates(…)     (layers src/templates/ onto targetDir)
        ├─ 7. seedDiscoveryArtifacts  (optional, if --discovery-dir given)
        ├─ 8. initGsdSdk              (currently a marker no-op)
        ├─ 9. bun install (assets)    (typically skipped on Phoenix 1.7+)
        └─10. git init + initial commit
```

Each step receives the same `StepContext`:

```ts
interface StepContext {
  targetDir: string;     // absolute path to project being bootstrapped
  vars: TemplateVars;    // substitution map for templates
  templateDir: string;   // <starter>/src/templates
  seedDir: string;       // <starter>/seed
  discoveryDir?: string; // optional Phase-2 deliverables dir
}
```

Reference: [src/lib/steps.ts:12-18](../src/lib/steps.ts#L12-L18),
[src/commands/init.ts:63-71](../src/commands/init.ts#L63-L71).

## Inputs

CLI flags parsed in [src/commands/init.ts](../src/commands/init.ts):

| Flag | Required | Default | Purpose |
|------|----------|---------|---------|
| `--project-slug <slug>` | yes | — | kebab-case slug, drives `targetDir` and `__PROJECT_SLUG__` |
| `--otp-app <app>` | yes | — | snake_case OTP app name, passed to `mix phx.new` |
| `--module-name <name>` | yes | — | PascalCase root Elixir module |
| `--product-name <name>` | yes | — | display name used in generated docs |
| `--client-name <name>` | yes | — | client/company name used in generated docs |
| `--default-locale <locale>` | no | `pl` | default i18n locale |
| `--discovery-dir <path>` | no | — | if set, step 7 seeds Phase-2 artifacts |
| `--target-dir <path>` | no | `./<project-slug>` | absolute path for the bootstrapped project |

`TemplateVars` derived inside `init.ts` from the flags:

- User-supplied: `__OTP_APP__`, `__MODULE_NAME__`, `__PRODUCT_NAME__`,
  `__CLIENT_NAME__`, `__PROJECT_SLUG__`, `__DEFAULT_LOCALE__`.
- Derived: `__OTP_APP_WEB__` = `<otp_app>_web`, `__MODULE_NAME_WEB__` =
  `<ModuleName>Web`, `__ASSETS_DIR__` = `apps/<otp_app>_web/assets`,
  `__DATE__` = today (ISO `YYYY-MM-DD`).

The two key locations for the placeholder list are
[src/lib/template.ts](../src/lib/template.ts) (`TemplateVars`) and
[tests/e2e/lib/constants.ts](../tests/e2e/lib/constants.ts)
(`PLACEHOLDER_KEYS`); they MUST stay in sync — the leak test depends on it.

The starter root is located by walking up from `import.meta.url` until a
directory with both `src/templates/` and `seed/` is found
([src/commands/init.ts:9-21](../src/commands/init.ts#L9-L21)). This lets the
CLI be invoked from anywhere via `dist/index.js`.

## The 10 steps

### Step 1 — Check prerequisites

File: [src/lib/prerequisites.ts](../src/lib/prerequisites.ts)

Read-only. Shells out to each tool's `--version` and compares against a
minimum. Failures are accumulated and reported together; the step throws if
any tool is missing or too old.

Checked tools and minimums:

| Tool | Min | How version is extracted |
|------|-----|--------------------------|
| Elixir | 1.17.0 | regex on `elixir --version` |
| Erlang/OTP | 27 | `erl -eval 'io:format(…otp_release…)'` |
| Phoenix installer (`mix phx.new`) | 1.7.0 | `mix phx.new --version` |
| PostgreSQL | 15 | `psql --version` |
| Git | 2.0.0 | `git --version` |
| Node.js | 20.0.0 | `node --version` |
| npm | 9.0.0 | `npm --version` |
| Bun | 1.1.0 | `bun --version` |

`bun` is the project's runtime (see `package.json`). `psql` is checked because
the generated Phoenix umbrella uses Postgres unconditionally (`--database
postgres` in step 2). Node + npm are present because steps 3, 4, and 5 all
shell out to `npx`.

### Step 2 — Generate Phoenix umbrella

```
mix phx.new <otp_app> --umbrella --database postgres --install
```

- Runs in `path.dirname(targetDir)` and **renames** the generator's output:
  `mix phx.new --umbrella` produces `<otp_app>_umbrella/`, not `<otp_app>/`.
  After the generator finishes, the step `fs.renameSync` it to the requested
  `targetDir` name ([src/lib/steps.ts:57-65](../src/lib/steps.ts#L57-L65)).
- `--install` is intentional: it accepts the "Fetch and install dependencies?"
  prompt up front so the run does not block on stdin under CI / smoke. See
  comment at [src/lib/steps.ts:49-50](../src/lib/steps.ts#L49-L50).
- Throws if the expected `<otp_app>_umbrella/` directory does not appear.

After this step, `targetDir` exists and contains a standard Phoenix umbrella:
`apps/<otp_app>/`, `apps/<otp_app>_web/`, root `mix.exs`, `config/`, etc.

### Step 3 — Initialize GSD

```
npx @opengsd/get-shit-done-redux@latest
```

Runs in `targetDir`. Writes the Get-Shit-Done planning harness (`.planning/`,
GSD commands and skills). This populates the artifacts that later
`gsd-*` commands operate on.

### Step 4 — Initialize Accrete decision records

```
npx -y github:appunite/accrete init
```

Runs in `targetDir`. Bootstraps the Accrete ADR/decision tracking layer.

**Pulled from GitHub, not npm.** The npm name is a stale placeholder; the
canonical source is `appunite/accrete` on GitHub. See comment at
[src/lib/steps.ts:80-81](../src/lib/steps.ts#L80-L81).

### Step 5 — Install community skills

```
npx skills init
npx skills add <repo> --skill <name> -y      (×3)
```

Installs three skill packs that the generated project relies on:

| Repo | Skill |
|------|-------|
| `softaworks/agent-toolkit` | `react-dev` |
| `vinnie357/claude-skills` | `phoenix-framework` |
| `sickn33/antigravity-awesome-skills` | `elixir-pro` |

The `-y` flag is **load-bearing**. Without it the skills CLI prompts for an
agent picker; under non-TTY invocations (CI, smoke) the picker silently fails
through and no skill is installed.

### Step 6 — Overlay the Process Native harness

File: [src/lib/template.ts](../src/lib/template.ts).

This is where the starter's value-add — the harness contract — is layered on
top of all the upstream output from steps 2–5.

Order of operations inside step 6:

1. **Pre-clear harness-owned root files.** `AGENTS.md`, `CLAUDE.md`, and
   `QUICKSTART.md` are removed from `targetDir` if upstream tools generated
   them. Phoenix 1.8+ ships its own generic `AGENTS.md`; the overlay's
   "skip if exists" rule would otherwise drop our task-routing harness on the
   floor. See `HARNESS_OWNED_ROOT_FILES` at
   [src/lib/steps.ts:108-112](../src/lib/steps.ts#L108-L112).
2. **Recursive overlay.** `overlayTemplates(templateDir, targetDir, vars)`
   walks `src/templates/` and, for every file, writes the substituted contents
   to the matching path in `targetDir` **unless that path already exists**.
   Directory names and file names are themselves substituted (so a template
   at `apps/__OTP_APP__/lib/foo.ex` lands at `apps/<otp_app>/lib/foo.ex`).
3. **Seed `.planning/`.** `seed/state-template.md` is substituted and written
   to `.planning/STATE.md`. `seed/config.json` is copied verbatim to
   `.planning/config.json`.

Overlay invariants encoded in [template.ts](../src/lib/template.ts):

- **Never overwrite upstream output** (line 54). The exception is the
  pre-clear in step 6 itself for the three harness-owned root files.
- **Naive `String.replaceAll` substitution** over `__KEY__` placeholders,
  applied to both content and paths.
- **Binary files** (extensions in `BINARY_EXTENSIONS` — images, fonts,
  archives) are `copyFileSync`'d without substitution.

If you need to alter a Phoenix-generated file, **do not** mirror it under
`src/templates/` — the overlay will skip it. Patch it in a dedicated step
instead.

`src/templates/` currently contains:

- `AGENTS.md`, `CLAUDE.md`, `QUICKSTART.md` — the harness contract.
- `coveralls.json` — coverage config.
- `e2e/` — Playwright skeleton.
- `scripts/` — CI gate helpers (`check-decisions.sh`, `check-deps.sh`).

### Step 7 — Seed discovery artifacts (optional)

File: [src/lib/discovery.ts](../src/lib/discovery.ts).

No-op when `--discovery-dir` is omitted.

When given, copies up to five Phase-2 deliverables from the discovery dir
into `.ai/reference/` under the new project:

| Source | Destination | Meaning |
|--------|-------------|---------|
| `domain-model.md` | `.ai/reference/domain/DOMAIN-DISCOVERY.md` | Event-storming domain model |
| `gap-analysis.md` | `.ai/reference/domain/GAP-ANALYSIS.md` | Software audit and gap analysis |
| `integration-map.md` | `.ai/reference/tech/INTEGRATION-MAP.md` | IT infra and integration points |
| `product-backlog.md` | `.ai/reference/domain/PRODUCT-BACKLOG.md` | Prioritized backlog |
| `milestone-plan.md` | `.ai/reference/domain/MILESTONE-PLAN.md` | Milestone defs and migration strategy |

Missing sources are warned and skipped — the step is best-effort across the
five known artifacts.

After copying, the step **appends a "Domain Context" section to
`seed/foundation-prompt.md`** in the *starter repo itself* (not the target
project). This is a deliberate side-effect on the starter that GSD picks up
when the user later runs `gsd-sdk init` with that prompt.

This is the only place where `pns init` mutates a file outside `targetDir`.
The smoke harness snapshots and restores `seed/foundation-prompt.md` around
its run; any new code path that does similar must do the same — see the
universal rules in [AGENTS.md](../AGENTS.md).

### Step 8 — Initialize GSD SDK (marker step)

Currently a no-op marker. It logs whether `.claude/get-shit-done/` already
exists; if not, the message is "GSD SDK will be configured during first
gsd-sdk init run." There is no SDK-wiring code today.

This step is preserved as a slot for future SDK bootstrap logic without
having to re-number subsequent steps.

### Step 9 — Standardize on Bun for asset builds

```
(cd apps/<otp_app>_web/assets && bun install)
```

Conditional. The step skips with a warning if `apps/<otp_app>_web/assets/`
does not exist, and skips quietly if `assets/package.json` is absent —
which is the default for Phoenix 1.7+, where esbuild/tailwind are managed via
Hex packages instead of npm. So in practice on current Phoenix this step
typically logs "No assets/package.json (Phoenix 1.7+ default), skipping bun
install" and exits.

When a `package.json` *is* present, the step removes any
`package-lock.json` (lockfile is owned by `bun.lockb` instead) and runs
`bun install` in `assetsDir`.

### Step 10 — Initial git commit

```
git init                  (only if .git/ missing)
git add -A
git commit -m "chore: bootstrap Process Native project via pns init"
```

Runs in `targetDir`. `mix phx.new` already initializes a git repo, so the
`git init` branch usually does not trigger. The single commit captures the
union of upstream output (steps 2–5), the harness overlay (step 6), seeded
discovery artifacts (step 7), and any asset-install changes (step 9).

## Final state of the target directory

After a successful `pns init` the project contains:

```
<target>/
├── .git/                          ← from step 2 (or step 10 fallback)
├── .planning/                     ← step 3, plus STATE.md + config.json from step 6
│   ├── STATE.md                   ← substituted from seed/state-template.md
│   └── config.json                ← copied from seed/config.json
├── .accrete/                      ← step 4
├── .claude/                       ← step 3 (commands) + step 5 (skills)
├── .ai/reference/                 ← step 7 (only if --discovery-dir given)
├── AGENTS.md, CLAUDE.md, QUICKSTART.md   ← harness, step 6
├── coveralls.json                 ← step 6
├── e2e/                           ← step 6
├── scripts/                       ← step 6
├── apps/
│   ├── <otp_app>/                 ← Phoenix umbrella, step 2
│   └── <otp_app>_web/
│       └── assets/                ← step 9 if package.json exists
├── config/, mix.exs, …            ← step 2
```

Plus a single initial commit on `main` containing everything above.

## Failure handling

Each step throws on error; [src/commands/init.ts:73-87](../src/commands/init.ts#L73-L87)
catches at the top level, logs `Bootstrap failed: <message>`, and exits with
status 1.

There is **no rollback**. A partial bootstrap leaves `targetDir` in whatever
state the failing step produced. The expected recovery is: read the error,
fix the underlying issue (e.g. install the missing tool, free the target
directory), `rm -rf <targetDir>`, and re-run. The starter is designed for
empty-target-dir runs; retrying into a non-empty target is not supported.

## Extending the pipeline

To add a step:

1. Implement an `async (ctx: StepContext) => Promise<void>` in
   [src/lib/steps.ts](../src/lib/steps.ts).
2. Append it to `ALL_STEPS` at the bottom of that file.
3. Bump `TOTAL_STEPS` so the progress prefix `[N/TOTAL]` stays accurate.

Steps 1–5 are external-tool ordered and must not be moved. Steps 6–10 can be
extended but the order constraints still apply: overlay must run after the
upstream generators (or its "skip if exists" rule eats your templates), and
the git commit must run last (or it will not capture later changes).

If a new step needs a new template placeholder, update **both**
`TemplateVars` in [src/lib/template.ts](../src/lib/template.ts) and
`PLACEHOLDER_KEYS` in
[tests/e2e/lib/constants.ts](../tests/e2e/lib/constants.ts) — the leak test
relies on the two lists being identical.

If a new step mutates anything outside `targetDir` (as step 7 does to
`seed/foundation-prompt.md`), the smoke harness must snapshot and restore it,
matching the existing pattern in `scripts/smoke.sh`.
