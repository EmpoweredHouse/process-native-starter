# process-native-starter

TypeScript CLI (`pns`) that bootstraps new Process Native projects with AppUnite's engineering harness.

## What It Does

`pns init` generates a production-ready Phoenix/LiveReact project with:

- **Phoenix umbrella** with LiveView + LiveReact + React 19 + Tailwind v4 + ShadCN
- **AI engineering harness** — progressive disclosure AGENTS.md architecture, lessons.md, reference docs
- **Decision records** — ADR/PDR/SDR templates via Accrete
- **GSD integration** — milestone-driven development with Get Shit Done SDK
- **Community skills** — react-dev, phoenix-framework, elixir-pro
- **CI/CD** — GitHub Actions with Credo, ESLint, Sobelow, Dialyzer, coverage, E2E
- **Quality gates** — dependency currency, decision compliance, harness validation

## Quick Start

```bash
bun install
bun run build
bun link        # makes `pns` available on PATH

pns init \
  --project-slug my-app \
  --otp-app my_app \
  --module-name MyApp \
  --product-name "My App" \
  --client-name "Client Name" \
  --discovery-dir ./discovery-output/
```

See [QUICKSTART.md](QUICKSTART.md) for full setup guide including GSD workflow.

## Bootstrap Sequence

| Step | Action | Tool |
|------|--------|------|
| 1 | Validate prerequisites | `pns` |
| 2 | Create Phoenix umbrella | `mix phx.new` |
| 3 | Initialize GSD | `npx @opengsd/get-shit-done-redux@latest` |
| 4 | Initialize Accrete | `npx -y github:appunite/accrete init` |
| 5 | Install community skills | `npx skills add` |
| 6 | Overlay Process Native harness | `pns` (template substitution) |
| 7 | Seed discovery artifacts | `pns` (optional `--discovery-dir`) |
| 8 | Wire GSD SDK | `pns` |
| 9 | Standardize on Bun | `bun install` |
| 10 | Initial git commit | `git` |
| 11 | Plan foundation milestone | `gsd-sdk init` (developer) |
| 12 | Execute foundation milestone | `gsd-sdk auto` (developer) |

Steps 1-10 are automated. Steps 11-12 are run by the developer with GSD.

## Architecture

```
process-native-starter/
├── src/
│   ├── index.ts              # CLI entry point
│   ├── commands/
│   │   ├── init.ts           # Bootstrap command
│   │   └── validate.ts       # Harness validation command
│   ├── lib/
│   │   ├── log.ts            # Colored output
│   │   ├── prerequisites.ts  # Tool version checks
│   │   ├── template.ts       # File overlay with variable substitution
│   │   ├── discovery.ts      # Discovery artifact seeding
│   │   ├── steps.ts          # 10 bootstrap steps
│   │   └── validate.ts       # Harness structure validation
│   └── templates/            # Files overlaid onto generated project
├── seed/                     # GSD prompt context and format references
├── docs/
│   └── Process Native Software Blueprint/  # Submodule
├── package.json
├── tsconfig.json
├── QUICKSTART.md
└── README.md
```

## Template Variables

| Variable | Example | Source |
|----------|---------|--------|
| `__OTP_APP__` | `my_app` | `--otp-app` |
| `__OTP_APP_WEB__` | `my_app_web` | Derived |
| `__MODULE_NAME__` | `MyApp` | `--module-name` |
| `__MODULE_NAME_WEB__` | `MyAppWeb` | Derived |
| `__PRODUCT_NAME__` | `My App` | `--product-name` |
| `__CLIENT_NAME__` | `Client Name` | `--client-name` |
| `__PROJECT_SLUG__` | `my-app` | `--project-slug` |
| `__DEFAULT_LOCALE__` | `pl` | `--default-locale` |
| `__ASSETS_DIR__` | `apps/my_app_web/assets` | Derived |
| `__DATE__` | `2026-04-12` | Generated |

## Discovery Artifacts

When `--discovery-dir` is provided, Phase 2 deliverables are seeded into the generated project:

| Source File | Destination |
|-------------|-------------|
| `domain-model.md` | `.ai/reference/domain/DOMAIN-DISCOVERY.md` |
| `gap-analysis.md` | `.ai/reference/domain/GAP-ANALYSIS.md` |
| `integration-map.md` | `.ai/reference/tech/INTEGRATION-MAP.md` |
| `product-backlog.md` | `.ai/reference/domain/PRODUCT-BACKLOG.md` |
| `milestone-plan.md` | `.ai/reference/domain/MILESTONE-PLAN.md` |

## Key Design Decisions

1. **Upstream-first** — `mix phx.new`, GSD, Accrete, skills install BEFORE overlay. Overlay never overwrites.
2. **GSD owns `.planning/`** — Starter does NOT seed ROADMAP.md or PROJECT.md. GSD creates them interactively.
3. **Seed as prompt context** — `seed/` shows GSD the expected file formats, not files to copy.
4. **Blueprint as submodule** — Service delivery methodology is shared across all projects.
5. **Community skills over bundled** — Test guidelines come from external repos, not the starter.

## Development

```bash
bun install          # Install deps
bun run dev -- init  # Run CLI in dev mode
bun run build        # Build for distribution
```

## Testing

**Tier 2 — full E2E smoke (~3-5 min, network required):**

```bash
PNS_E2E=1 bun run smoke      # bootstraps two projects + runs eval suite
```

The harness:
1. Verifies prerequisites (`elixir`, `mix`, `bun`, `node`, `git`, `psql`).
2. Builds the CLI.
3. Bootstraps `northwind-coffee/` (bare) and `northwind-coffee-disco/`
   (with `tests/fixtures/discovery-sample/`) into a `mktemp` scratch dir.
4. Runs `bun test tests/e2e/` against both. Snapshots and restores
   `seed/foundation-prompt.md` so the run leaves the starter clean.

Artifacts persist under the printed `$SMOKE_DIR` for inspection. Set
`PNS_E2E_KEEP=0` to clean on success, or `PNS_E2E_BARE_ONLY=1` to skip
the discovery bootstrap.

**Re-running evals against an existing scratch dir** (no rebootstrap):

```bash
SMOKE_BARE_DIR=/tmp/pns-smoke-XXXXXX/northwind-coffee \
SMOKE_DISCO_DIR=/tmp/pns-smoke-XXXXXX/northwind-coffee-disco \
SMOKE_FOUNDATION_AFTER=/tmp/pns-smoke-XXXXXX/foundation-prompt.after.md \
bun run test:e2e
```

Eval coverage is documented in [docs/features/PRD-tier2-smoke-and-eval-suite.md](docs/features/PRD-tier2-smoke-and-eval-suite.md).
