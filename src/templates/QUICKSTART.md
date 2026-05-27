# Quickstart — __PRODUCT_NAME__

## Prerequisites

| Tool | Minimum Version |
|------|----------------|
| Elixir | 1.17+ |
| Erlang/OTP | 27+ |
| PostgreSQL | 15+ |
| Git | 2.0+ |
| Node.js | 20+ |
| Bun | 1.1+ |

## Development Setup

```bash
mix deps.get
cd apps/__OTP_APP_WEB__/assets && bun install && cd ../../..
mix ecto.create
mix ecto.migrate
mix phx.server
```

Visit http://localhost:4000

## Foundation Milestone

### Plan (GSD walks through Questions → Research → Requirements → Roadmap)

```bash
gsd-sdk init
# Or: /gsd:new-project
```

Use the foundation prompt from `.planning/foundation-prompt.md`.

### Execute (autonomous: discuss → plan → execute → verify per phase)

```bash
gsd-sdk auto
# Or: /gsd:autonomous
```

## GSD Workflow

| Action | CLI | Claude Code |
|--------|-----|-------------|
| Check progress | `gsd-sdk run progress` | `/gsd:progress` |
| Discuss next phase | `gsd-sdk run discuss-phase` | `/gsd:discuss-phase` |
| Plan phase | `gsd-sdk run plan-phase` | `/gsd:plan-phase` |
| Execute phase | `gsd-sdk run execute-phase` | `/gsd:execute-phase` |
| Verify work | `gsd-sdk run verify-work` | `/gsd:verify-work` |
| New milestone | `gsd-sdk run new-milestone` | `/gsd:new-milestone` |

## Decision Records

```bash
/accrete.decide
```

## Validate Harness

```bash
pns validate
```

## Full GSD Documentation

https://github.com/gsd-build/get-shit-done/blob/main/docs/USER-GUIDE.md
