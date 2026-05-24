# PRD — Tier-2 E2E Smoke Harness, Sample Discovery, and Eval Suite

| | |
|---|---|
| **Status** | Draft |
| **Owner** | Karol Wojtaszek |
| **Date** | 2026-04-26 |
| **Component** | `process-native-starter` (CLI + harness validation) |

---

## 1. Problem & Motivation

`pns init` chains real external tools (`mix phx.new`, GSD SDK, Accrete, community skills, Bun, Git) and overlays the Process Native harness onto the result. The existing CI workflow at [.github/workflows/smoke-test.yml](../../.github/workflows/smoke-test.yml) exercises this end-to-end on every push to `main`, but it has three gaps for the local development loop:

1. **Not runnable locally as-is** — tightly coupled to GitHub Actions services (`postgres:17`), shell snippets, and `node dist/index.js` invocations.
2. **Trivial discovery fixture** — `echo "# Domain Model" > sample-discovery/domain-model.md`. Proves the *copy* works but exercises nothing about whether realistic discovery content lands correctly or enriches the foundation prompt sensibly.
3. **Evals are inline shell asserts** — opaque pass/fail, no per-check granularity, no easy way to add new invariants.

This PRD specifies (a) a realistic sample discovery directory, (b) a local tier-2 smoke script gated behind `PNS_E2E=1`, and (c) a `bun test`-based eval suite that runs against the *generated* project to verify both the **environment** (compiles, deps resolve, GSD/Accrete wired) and the **harness** (progressive disclosure intact, no placeholder leakage, discovery seeded). The eval suite is reusable from CI by replacing the inline shell asserts in `smoke-test.yml`.

---

## 2. Goals

- A developer can run a single command (`PNS_E2E=1 bun run smoke`) and get a definitive pass/fail on whether `pns init` produces a correct project.
- Eval failures pinpoint **which invariant** broke (per-test output), not just "smoke failed."
- The discovery seeding path is exercised against **realistic content**, not stub headers.
- The sample discovery directory doubles as a reference example of Phase 2 deliverables — useful for onboarding new consultants.
- Source-of-truth for harness invariants stays in `src/lib/` (no duplication in test code).

## 3. Non-Goals

- Replacing or modifying [.github/workflows/smoke-test.yml](../../.github/workflows/smoke-test.yml) in this work. (CI parity is a follow-up.)
- Running `mix ecto.create` / database setup (deferred to a future tier-3).
- Fixing the latent bug where `step7SeedDiscovery` mutates the starter's own `seed/foundation-prompt.md`. We work around it; we do not fix it here.
- A `pns validate --fix` implementation.

## 4. Scope Decisions (Confirmed)

- **Scenario:** Northwind Coffee Roasters — fictional wholesale coffee roastery digitizing order intake, replacing spreadsheets.
- **Location:** `tests/fixtures/discovery-sample/` + `tests/e2e/`.
- **Autonomy:** gated by `PNS_E2E=1` to prevent accidental long runs.

---

## 5. Requirements

### 5.1 Sample Discovery Directory

**Location:** `tests/fixtures/discovery-sample/`

**Fictional client:** Northwind Coffee Roasters — a regional wholesale coffee roastery in Portland, OR. Roasts and ships beans to ~80 cafés. Currently runs on a tangle of Google Sheets, email orders, and a 12-year-old QuickBooks instance. The Process Native rebuild digitizes order intake, roast scheduling, fulfillment, and café billing.

This scenario is process-heavy (clear bounded contexts: Order Intake, Roast Scheduling, Fulfillment, Billing, Café Relationships), has obvious gaps (manual roast batching, paper packing slips), and has plausible integrations (QuickBooks Online, Stripe, ShipStation, café POS APIs) — exercising every discovery file format meaningfully without requiring real client data.

**Files** (each maps via [src/lib/discovery.ts:11-37](../../src/lib/discovery.ts#L11-L37)):

| File | Lines (approx) | Content |
|---|---|---|
| `domain-model.md` | ~150 | Event-storming output: bounded contexts (Order Intake, Roast Scheduling, Fulfillment, Billing, Café Directory), domain events (`OrderPlaced`, `RoastBatchScheduled`, `ShipmentDispatched`, `InvoiceIssued`), aggregates, ubiquitous language glossary (10–15 terms). |
| `gap-analysis.md` | ~100 | Current-state pain points: 6–8 prioritized gaps (manual roast batching, no inventory visibility, duplicate data entry into QuickBooks, no SLA tracking) with severity/effort/impact ratings. |
| `integration-map.md` | ~80 | External systems: QuickBooks Online (REST), Stripe (webhooks), ShipStation (REST), Square POS (read-only sync), email/SMTP. Internal boundaries between contexts. ASCII diagram. |
| `product-backlog.md` | ~120 | 12–15 user stories in `As a … I want … so that …` format with priority (P0/P1/P2), bounded context tag, and acceptance criteria. Examples: "P0: Café places order via portal", "P1: Roastmaster sees aggregated daily roast plan". |
| `milestone-plan.md` | ~80 | 3 proposed milestones (M1 Order Intake MVP, M2 Roast & Fulfillment, M3 Billing & Reporting) with success criteria, dependencies, and rough sequencing. |

**Total:** ~530 lines. A short `tests/fixtures/discovery-sample/README.md` (~20 lines) explains the scenario and notes "fictional, for testing only."

### 5.2 Tier-2 Smoke Harness

**Location:** `scripts/smoke.sh`

**Behavior:**
1. Refuse to run unless `PNS_E2E=1` is set in the environment. Print a one-liner explaining why and exit 0 (so casual `./scripts/smoke.sh` doesn't fail unrelated CI).
2. Verify prerequisites locally (`elixir`, `mix`, `bun`, `node`, `psql`, `git`) — short-circuit with a clear error if missing. Reuses the patterns in [src/lib/prerequisites.ts](../../src/lib/prerequisites.ts).
3. Create a fresh temp dir: `SMOKE_DIR=$(mktemp -d -t pns-smoke-XXXXXX)`. Trap `EXIT` to print the path (don't auto-clean — let the user inspect). Honor `PNS_E2E_KEEP=0` to clean on success.
4. Build the CLI: `bun install && bun run build`.
5. Run **two bootstraps** in `$SMOKE_DIR`:
   - `coffee-bare/` — no `--discovery-dir`, baseline harness only.
   - `coffee-disco/` — with `--discovery-dir tests/fixtures/discovery-sample/`, exercises the discovery seeding path.
6. Export `SMOKE_BARE_DIR` and `SMOKE_DISCO_DIR` env vars and invoke `bun test tests/e2e/`. The eval suite reads those vars and asserts invariants on both projects.
7. Final summary: pass/fail count, path to `$SMOKE_DIR`, time elapsed.

**Why not pure-shell asserts:** the existing `smoke-test.yml` shows that approach scales poorly past 10 checks. Putting asserts in `bun test` gives per-check granularity, color output, parallelism, and easy local re-runs (`bun test tests/e2e/harness-structure.test.ts` to drill in).

**Wiring:** add to [package.json](../../package.json) scripts:
```json
"smoke": "scripts/smoke.sh",
"test:e2e": "bun test tests/e2e/"
```

### 5.3 Eval Test Suite

**Location:** `tests/e2e/`

**Framework:** `bun test` (zero-config, already present via `@types/bun`).

**Shared helpers:** `tests/e2e/lib/assertions.ts`
- `assertFileExists(path)` — wraps `fs.existsSync` with a clear failure message.
- `assertNoPlaceholders(path, vars)` — scans a file for any `__VAR__` substring matching `Object.keys(vars)`.
- `assertAtRefsResolve(path, repoRoot)` — re-implements pass 1 of [src/lib/validate.ts:54-85](../../src/lib/validate.ts#L54-L85) as a per-file assertion (proven logic; we just want it inline-callable from tests).
- `assertCommandSucceeds(cmd, opts)` — wraps `execSync`, captures stdout/stderr for failure messages.
- `getProjectDir(envVar)` — reads `SMOKE_BARE_DIR` / `SMOKE_DISCO_DIR`, fails fast if unset.

#### `tests/e2e/environment.test.ts` — generated project is a working Phoenix umbrella

| Eval | What it checks |
|---|---|
| `compiles cleanly` | `mix deps.get && mix compile` exits 0 in `coffee-bare/`. |
| `assets install` | `apps/<otp_app>_web/assets/node_modules/` exists (proves step 9 ran). |
| `git history is clean` | `git log -1 --pretty=%s` matches `chore: bootstrap Process Native project via pns init` (step 10). |
| `GSD wired` | `.planning/config.json` parseable JSON; `.planning/STATE.md` exists with no `__VAR__` leakage. |
| `Accrete wired` | `.decisions/` directory present (created by `npx accrete init`). |
| `community skills installed` | `.claude/skills/react-dev/`, `phoenix-framework/`, `elixir-pro/` all present. |

#### `tests/e2e/harness-structure.test.ts` — overlay produces the expected file tree

| Eval | What it checks |
|---|---|
| `pns validate exits 0` | Run `node $STARTER/dist/index.js validate` in the project; exit code 0. Catches all 5 validation passes. |
| `golden manifest` | All 26 expected harness files (root `AGENTS.md`, `CLAUDE.md`, `.ai/AGENTS.md`, `.ai/lessons.md`, `.ai/reference/{domain,design,tech}/AGENTS.md`, tech docs, GHA workflows, scripts, e2e Playwright config, etc.) exist. List derived from a checked-in `tests/e2e/fixtures/expected-manifest.json`. |
| `no placeholder leakage` | Walk every text file in the generated project, assert no `__OTP_APP__`, `__MODULE_NAME__`, `__PRODUCT_NAME__`, `__CLIENT_NAME__`, `__PROJECT_SLUG__`, `__DEFAULT_LOCALE__`, `__ASSETS_DIR__`, `__DATE__`, `__OTP_APP_WEB__`, `__MODULE_NAME_WEB__` substrings remain. Uses var keys from [src/commands/init.ts:30-41](../../src/commands/init.ts#L30-L41). |
| `client identity present` | `AGENTS.md` contains both `__PRODUCT_NAME__` value and `__CLIENT_NAME__` value (Northwind Coffee Roasters / "Northwind"). Catches regressions where templates stop using a variable. |
| `@ refs resolve from app-level files` | Extends pass 1 to also scan `apps/<otp_app>/AGENTS.md` and `apps/<otp_app>_web/AGENTS.md` if present. |
| `CLAUDE.md delegation invariant` | All `CLAUDE.md` files ≤5 non-empty lines and contain `@AGENTS.md` (mirrors pass 4 as a positive eval). |

#### `tests/e2e/discovery.test.ts` — `--discovery-dir` flow works on realistic input

| Eval | What it checks |
|---|---|
| `all 5 artifacts seeded` | Each of `DOMAIN-DISCOVERY.md`, `GAP-ANALYSIS.md`, `INTEGRATION-MAP.md`, `PRODUCT-BACKLOG.md`, `MILESTONE-PLAN.md` exists at the destinations defined in [src/lib/discovery.ts:11-37](../../src/lib/discovery.ts#L11-L37). |
| `byte-identical copies` | Each seeded file's SHA matches its source in `tests/fixtures/discovery-sample/`. Catches accidental rewrites/template substitution on discovery content. |
| `domain context appended` | After bootstrap, `seed/foundation-prompt.md` (in the *starter repo*, not the generated project) contains the `## Domain Context` section produced by [buildDomainContextSection](../../src/lib/discovery.ts#L63-L81). See Risk #1. |
| `bare project has no discovery files` | `coffee-bare/.ai/reference/domain/DOMAIN-DISCOVERY.md` does NOT exist (proves the optional flag is genuinely optional). |
| `discovery seeded files pass validate` | `pns validate` still exits 0 in `coffee-disco/` (discovery files don't break the harness). |

#### `tests/e2e/hygiene.test.ts` — guards against template-content regressions

| Eval | What it checks |
|---|---|
| `no hardcoded client refs` | Greps generated tree for known sentinel strings: `REH-MED`, `clinic_native`, `/Users/`, `karol@appunite`. Stronger than the existing CI hygiene check — runs against the *generated* output, catching leakage that survives substitution. |
| `no absolute paths` | No file in `apps/`, `.ai/`, `.claude/`, `.planning/` contains `/Users/`, `/home/`, or `C:\\`. |
| `no TODO_TEMPLATE markers` | Soft eval; passes today. Reserved for a future convention. |

**Total:** ~20 evals across 4 files. Each is small (≤30 lines) and runs in <1s once the bootstrap is done. Bootstrap dominates wall time (~3–5 min on a warm machine).

### 5.4 Wiring & Local UX

**`package.json` script additions:**
```json
"smoke": "scripts/smoke.sh",
"test:e2e": "bun test tests/e2e/",
"test:e2e:bare": "SMOKE_DISCO_DIR=skip bun test tests/e2e/environment.test.ts tests/e2e/harness-structure.test.ts"
```

**`README.md` — add a "Testing" section** (~15 lines) documenting:
```bash
PNS_E2E=1 bun run smoke      # full tier-2 (~3-5 min)
bun run test:e2e             # re-run evals against an existing $SMOKE_BARE_DIR / $SMOKE_DISCO_DIR
```

---

## 6. Critical Files

| Path | Action |
|---|---|
| `tests/fixtures/discovery-sample/domain-model.md` | Create (~150 lines) |
| `tests/fixtures/discovery-sample/gap-analysis.md` | Create (~100 lines) |
| `tests/fixtures/discovery-sample/integration-map.md` | Create (~80 lines) |
| `tests/fixtures/discovery-sample/product-backlog.md` | Create (~120 lines) |
| `tests/fixtures/discovery-sample/milestone-plan.md` | Create (~80 lines) |
| `tests/fixtures/discovery-sample/README.md` | Create (~20 lines) |
| `tests/e2e/lib/assertions.ts` | Create — shared helpers |
| `tests/e2e/fixtures/expected-manifest.json` | Create — golden manifest |
| `tests/e2e/environment.test.ts` | Create — 6 evals |
| `tests/e2e/harness-structure.test.ts` | Create — 6 evals |
| `tests/e2e/discovery.test.ts` | Create — 5 evals |
| `tests/e2e/hygiene.test.ts` | Create — 3 evals |
| `scripts/smoke.sh` | Create — orchestrator with `PNS_E2E=1` gate |
| `package.json` | Edit — add `smoke`, `test:e2e`, `test:e2e:bare` scripts |
| `README.md` | Edit — add short "Testing" section |

**Existing logic reused (do not duplicate):**
- [src/lib/validate.ts](../../src/lib/validate.ts) — invoked via `pns validate` from a test, not reimplemented.
- [src/lib/prerequisites.ts](../../src/lib/prerequisites.ts) — patterns reused in `scripts/smoke.sh` for env checks.
- [src/lib/discovery.ts:11-37](../../src/lib/discovery.ts#L11-L37) — `DISCOVERY_MAPPINGS` imported into `discovery.test.ts` so source-of-truth stays in one place.
- [src/commands/init.ts:30-41](../../src/commands/init.ts#L30-L41) — `TemplateVars` keys imported into `harness-structure.test.ts` for placeholder scanning.

---

## 7. Risks & Mitigations

1. **Mutates `seed/foundation-prompt.md`** — `step7SeedDiscovery` appends to the starter's own `seed/foundation-prompt.md` ([src/lib/steps.ts:144-149](../../src/lib/steps.ts#L144-L149)). Running tier-2 with discovery will leave the starter dirty. **Mitigation:** `scripts/smoke.sh` snapshots `seed/foundation-prompt.md` to `$SMOKE_DIR/foundation-prompt.snapshot.md` before bootstrap and restores it after the eval suite finishes (regardless of pass/fail). Eval `domain context appended` reads the snapshot path. (Latent bug worth filing separately — out of scope here.)
2. **`mix phx.new` requires network + Hex.pm** — failure modes are opaque. Smoke script captures `mix` output to `$SMOKE_DIR/mix.log` and prints the tail on failure.
3. **Postgres requirement** — `mix compile` doesn't need a running Postgres, but anything that runs `mix ecto.create` would. Tier-2 deliberately stops at `mix compile`; full DB validation belongs in a future tier-3.
4. **Test flake from `npx skills add`** — these hit GitHub. If a skill repo is unreachable, the bootstrap fails. Document: tier-2 requires network; "could not resolve" failures should be retried, not investigated as harness bugs.

---

## 8. Verification

End-to-end smoke run:
```bash
cd /path/to/process-native-starter
PNS_E2E=1 bun run smoke
```

Expected output (happy path, ~3–5 min):
- `[smoke] PNS_E2E=1 detected, proceeding`
- `[smoke] prerequisites OK`
- `[smoke] building CLI...`
- `[smoke] bootstrapping coffee-bare...`
- `[smoke] bootstrapping coffee-disco...`
- `bun test tests/e2e/` — 20 pass, 0 fail
- `[smoke] PASS — 20 evals — artifacts at /tmp/pns-smoke-XXXXXX`

Targeted iteration (no rebuild):
```bash
SMOKE_BARE_DIR=/tmp/pns-smoke-XXXXXX/coffee-bare \
SMOKE_DISCO_DIR=/tmp/pns-smoke-XXXXXX/coffee-disco \
bun test tests/e2e/harness-structure.test.ts
```

Negative-path verification (proves evals catch regressions):
1. Edit `src/templates/AGENTS.md`, replace `__PRODUCT_NAME__` literal with the string `BROKEN`.
2. Re-run `PNS_E2E=1 bun run smoke`.
3. Expect: `harness-structure.test.ts > client identity present` fails with a clear diff.
4. Revert the edit.

CI parity (manual check, follow-up):
- After the suite is green locally, eyeball `.github/workflows/smoke-test.yml` and confirm every existing inline assert has an equivalent eval (or stronger one) in the new suite. Track gaps as follow-up issues — do not modify the CI file in this change.

---

## 9. Open Questions

- **Snapshot vs. fix:** is the `seed/foundation-prompt.md` mutation worth fixing now in `step7SeedDiscovery` (e.g. write the appended section to the *generated* project's `.planning/foundation-prompt.md` instead of mutating the starter)? Filed as a follow-up; this PRD works around it.
- **CI cutover timing:** when do we replace the inline shell asserts in `smoke-test.yml` with `bun run test:e2e`? Suggest: after one full week of green local runs.
