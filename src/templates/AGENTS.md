# __PRODUCT_NAME__ — Agent Guide

Process-native platform for __CLIENT_NAME__.

## Before Writing Code

1. Check the **Task Router** below — load the relevant guide(s).
2. Check `.decisions/adr/` for architectural decisions, `.decisions/pdr/` for product decisions.
3. Check `.ai/lessons.md` for known anti-patterns and gotchas.
4. For multi-context changes (3+ files, cross-app), review the plan in `.planning/phases/` first.
5. Read relevant AGENTS.md before writing code for that layer.

## How to Work — Prefer Subagents

Use the **Task tool** to spawn subagents for most implementation work. Subagents run in isolated context windows and return summaries — this keeps the main conversation clean for orchestration and decision-making.

### When to Spawn Subagents

- **Exploration & research** — codebase searches, reading multiple files, understanding a feature area.
- **Independent implementation tasks** — if two tasks touch different files/apps, run them as parallel subagents.
- **Test execution** — run tests in a subagent so verbose output doesn't flood the main context.
- **Cross-app changes** — spawn one subagent per app (e.g., backend + frontend in parallel).

### When NOT to Use Subagents

- Quick single-file edits (just edit directly).
- Tasks that need iterative user feedback mid-execution.
- Sequential tasks where each step depends on the previous result.

## Task Router

| Task | Guide(s) |
|------|----------|
| Backend context, schema, migration | `apps/__OTP_APP__/AGENTS.md` |
| Frontend component, page, hook | `apps/__OTP_APP_WEB__/AGENTS.md` |
| Multi-context feature | Both app guides + root planning |
| Architecture decision | Read existing `.decisions/adr/`, create new if needed |
| Product decision | Read existing `.decisions/pdr/`, create new if needed |
| Strategy decision | Read existing `.decisions/sdr/`, create new if needed |
| Security concern | This guide - Security Rules |
| Database migration | `apps/__OTP_APP__/AGENTS.md` - Migrations |
| REST endpoint | `apps/__OTP_APP__/AGENTS.md` - Controllers |
| React component | `apps/__OTP_APP_WEB__/AGENTS.md` - Components |
| LiveView | `apps/__OTP_APP_WEB__/AGENTS.md` - LiveView |
| Add a new umbrella app | Run `pns app add <name>` — seeds the app's AGENTS.md/CLAUDE.md from `.ai/pns/templates/app/` and registers it here. Edit those templates to change what new apps inherit. |
| Code review | `/review` skill (`.claude/skills/review/`) |

## Umbrella Map

| App | Path | Tech | Purpose |
|-----|------|------|---------|
| **__OTP_APP__** | `apps/__OTP_APP__/` | Elixir, Phoenix, Ecto, PostgreSQL | Business logic, contexts, schemas |
| **__OTP_APP_WEB__** | `apps/__OTP_APP_WEB__/` | Phoenix LiveView, LiveReact, React 19, Vite, TypeScript, Tailwind v4, ShadCN | Web interface, LiveViews, React components |

## Reference Modules

When creating something new, copy patterns from these canonical examples:

| Layer | Reference | Copy for |
|-------|-----------|----------|
| Backend | First domain context + schema | New domain contexts |
| Frontend | First LiveView + React page | New LiveView + React pages |
| Frontend | First custom hook | Custom React hooks |

## Documentation Structure

**For AI harness context** (patterns, architecture, domain knowledge):
- **Entry point:** `.ai/CLAUDE.md` → delegates to `.ai/AGENTS.md`
- **Harness guide:** `.ai/AGENTS.md` → Progressive disclosure to README.md, lessons.md, reference/
- **Architecture:** `.ai/reference/AGENTS.md` → tech/, domain/, design/ subdirectories
- **Lessons learned:** `.ai/lessons.md` → Recurring patterns and anti-patterns

**For business reference** (methodology, client context):
- **Service delivery methodology:** `docs/Process Native Software Blueprint/`
- **Client profile:** `docs/client/` — Business context, pain points

**For decisions and planning:**
- `.decisions/adr/` — Architecture decision records
- `.decisions/pdr/` — Product decision records
- `.decisions/sdr/` — Strategy decision records
- `.planning/ROADMAP.md` — Phase tracking and progress
- `.planning/PROJECT.md` — Project context and goals

**Rule:** When working on code, start with `.ai/CLAUDE.md` for progressive context loading. When discussing business model or client needs, reference `docs/`.

## Conventions

### Commits
- **Format**: Conventional Commits — `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`
- **Atomic commits**: One completed task per commit (enables git bisect, independent revert)
- **Co-authoring**: Always include `Co-Authored-By: Claude <noreply@anthropic.com>` at the end

### Naming
- **Code identifiers**: English only — modules, files, functions, columns, variables
- **Localized terms**: Only in i18n files and user-facing UI labels
- **File names**: snake_case (Elixir/React files), kebab-case (URLs)
- **Functions/variables**: snake_case (Elixir), camelCase (TypeScript/JavaScript)
- **Database columns**: snake_case always

### MECE Task Breakdown
- Mutually Exclusive, Collectively Exhaustive
- Break complex tasks into non-overlapping steps
- Ensure all aspects are covered
- Validate completeness before execution

### Read Before Edit
- Always read existing code before modifying
- Understand existing patterns and conventions
- Copy successful patterns from reference modules
- Maintain consistency with codebase style

## Critical Rules

### Architecture
- **Bounded contexts must be respected** — no cross-context direct calls. Use explicit interfaces.
- **LiveView is thin** — all business logic lives in Phoenix contexts, not LiveViews.
- **React renders only** — LiveView owns state, React receives props and sends events via LiveReact.
- **Location scoping is mandatory** — all queries must filter by `location_id` from session.
- **English in code, localized in UI** — all identifiers English, localized text only in i18n.

### Testing (TDD)
- **Red** — Write a failing test first.
- **Green** — Minimum code to pass.
- **Refactor** — Clean up, keep tests green.
- **Coverage** — Maintain 90%+ coverage.
- **Critical paths first** — Core business workflows get highest test coverage.

### Security
- **NEVER store secrets in code** — use environment variables, Secret Manager.
- **Validate ALL user input** — Ecto changesets (backend), TypeScript types + HTML sanitization (frontend).
- **CSRF protection** — enabled by default in Phoenix, verify token in JavaScript POST/PUT calls.
- **Location isolation** — no cross-location data leaks (enforce via query scoping).

### Code Quality
- **Type specifications** — `@spec` on all public functions (Elixir), strict TypeScript with no `any`.
- **Error handling** — Railway-oriented: `{:ok, _}` / `{:error, _}` on all Elixir context functions.
- **Dependency management** — Always use newest versions.
- **Linters encode standards** — Credo (Elixir), ESLint (TypeScript) — when a pattern should be enforced, add it as a lint rule.
- **Migrations are additive-only** — no column/table removal, new columns must have defaults or allow null.

### Repository as System of Record
- **If it's not in the repo, it doesn't exist** — no Slack decisions, no undocumented choices.
- **Significant decisions get records** — create ADR/PDR/SDR in `.decisions/`.
- **Progressive disclosure** — this file is a table of contents, not an encyclopedia. Follow links for depth.

## Key Commands

```bash
# Development
mix phx.server                      # Start Phoenix server
cd apps/__OTP_APP_WEB__/assets && bun run dev  # Start Vite dev server

# Tests (run per app)
cd apps/__OTP_APP__ && mix test
cd apps/__OTP_APP_WEB__/assets && npm test

# Coverage
mix coveralls                       # Check coverage (90% threshold)

# Linting / Formatting
mix format --check-formatted        # Check Elixir formatting
mix credo --strict                  # Elixir static analysis
cd apps/__OTP_APP_WEB__/assets && npx eslint .  # TypeScript linting
cd apps/__OTP_APP_WEB__/assets && npx tsc --noEmit  # TypeScript check

# Security
mix sobelow --config --exit --threshold medium --root apps/__OTP_APP_WEB__
mix deps.audit                      # Hex dependency audit
cd apps/__OTP_APP_WEB__/assets && npm audit --audit-level=high

# Dependencies
mix deps.get                        # Install Elixir deps
cd apps/__OTP_APP_WEB__/assets && bun install  # Install npm deps
bash scripts/check-deps.sh          # Check dependency currency

# Database
mix ecto.create                     # Create database
mix ecto.migrate                    # Run migrations
mix ecto.rollback                   # Rollback last migration
mix ecto.gen.migration name         # Generate new migration
```

## Documentation

After implementing features or making architectural changes:
- Create ADR in `.decisions/adr/` for architecture decisions
- Create PDR in `.decisions/pdr/` for product decisions
- Update ROADMAP.md in `.planning/` when phase scope changes
- Add lessons to `.ai/lessons.md` when discovering new anti-patterns

## Self-Improvement

1. **After fixing a mistake**: Add lesson to `.ai/lessons.md` with Context/Problem/Rule/Applies-to.
2. **After discovering a non-obvious pattern**: Add lesson.
3. **If a lesson is universally important**: Promote to the relevant app AGENTS.md or root.
4. **When a pattern should be enforced**: Add a Credo/ESLint rule instead of documenting it.
