# Quickstart

## Prerequisites

| Tool | Minimum Version | Install |
|------|----------------|---------|
| Elixir | 1.18+ | `brew install elixir` |
| Erlang/OTP | 28+ | (installed with Elixir) |
| PostgreSQL | 18+ | `brew install postgresql@18` |
| Git | 2.0+ | `brew install git` |
| Node.js | 24+ | `brew install node` |
| npm | 10+ | (installed with Node.js) |
| Bun | 1.1+ | `curl -fsSL https://bun.sh/install \| bash` |

## Bootstrap a New Project

```bash
# Install the starter CLI
bun install
bun run build
bun link        # makes `pns` available on PATH

# Bootstrap a new Process Native project
pns init \
  --project-slug my-app \
  --otp-app my_app \
  --module-name MyApp \
  --product-name "My App" \
  --client-name "Client Name"
```

The command will create a new directory with the name my-app, with apps/my_app and apps/my_app_web directories. 

### With Discovery Artifacts

If you have Phase 2 (Process Mapping & IT Audit) deliverables:

```bash
pns init \
  --project-slug my-app \
  --otp-app my_app \
  --module-name MyApp \
  --product-name "My App" \
  --client-name "Client Name" \
  --discovery-dir ./discovery-output/
```

Expected discovery files: `domain-model.md`, `gap-analysis.md`, `integration-map.md`, `product-backlog.md`, `milestone-plan.md`

## Post-Bootstrap Setup

```bash
cd my-app
mix deps.get
mix ecto.create
mix phx.server
```

## Foundation Milestone (Steps 11-12)

After bootstrap and initial commit, use GSD to plan and execute the foundation milestone.

### Step 11: Plan Foundation Milestone

```bash
gsd-sdk init
# Or via Claude Code:
/gsd:new-project
```

GSD walks through: **Questions → Research → Requirements → Roadmap**

Use the foundation prompt from `seed/foundation-prompt.md` as input.

### Step 12: Execute Foundation Milestone

```bash
gsd-sdk auto
# Or via Claude Code:
/gsd:autonomous
```

GSD autonomously runs: **discuss → plan → execute → verify** for each phase.

## Ongoing GSD Workflow

| Action | CLI | Claude Code |
|--------|-----|-------------|
| Check progress | `gsd-sdk run progress` | `/gsd:progress` |
| Discuss next phase | `gsd-sdk run discuss-phase` | `/gsd:discuss-phase` |
| Plan phase | `gsd-sdk run plan-phase` | `/gsd:plan-phase` |
| Execute phase | `gsd-sdk run execute-phase` | `/gsd:execute-phase` |
| Verify work | `gsd-sdk run verify-work` | `/gsd:verify-work` |
| Insert urgent phase | `gsd-sdk run insert-phase` | `/gsd:insert-phase` |
| New milestone | `gsd-sdk run new-milestone` | `/gsd:new-milestone` |

## Decision Records

Capture significant decisions using Accrete:

```bash
/accrete.decide
```

Creates ADR (architecture), PDR (product), or SDR (strategy) decision records in `.decisions/`.

## Seed Files Reference

The `seed/` directory contains structural references for GSD prompt context — NOT files that get copied to `.planning/`. GSD creates PROJECT.md, ROADMAP.md, etc. through its interactive workflow. Seed files ensure GSD produces output in the established Process Native format.

| File | Purpose |
|------|---------|
| `foundation-prompt.md` | Default prompt for `gsd-sdk init` |
| `project-structure.md` | PROJECT.md format reference |
| `roadmap-structure.md` | ROADMAP.md format reference |
| `requirements-structure.md` | REQUIREMENTS.md format reference |
| `state-template.md` | STATE.md initial template (copied to `.planning/`) |
| `config.json` | GSD config defaults (copied to `.planning/`) |
| `architecture-structure.md` | ARCHITECTURE.md format reference |
| `stack-structure.md` | STACK.md format reference |
| `pitfalls-structure.md` | PITFALLS.md format reference |

## Validate Harness

```bash
pns validate
```

Checks: `@` reference resolution, progressive disclosure chains, AGENTS.md structure, CLAUDE.md delegation, lessons.md format.

## Full GSD Documentation

https://github.com/gsd-build/get-shit-done/blob/main/docs/USER-GUIDE.md
