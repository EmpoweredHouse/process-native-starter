# tests/AGENTS.md

Scoped guide for the e2e/eval suite.

## There is no unit test layer

Everything in `tests/` is **end-to-end against bootstrapped projects**, not against `src/`. Tests read files from `$SMOKE_BARE_DIR` / `$SMOKE_DISCO_DIR` (set by `scripts/smoke.sh`) and assert on the *generated* project's shape, contents, and behaviour.

If you're tempted to write a unit test against `src/lib/template.ts` — don't. Add an e2e assertion that proves the substitution produced the right artifact in the bootstrapped project.

## Layout

- `e2e/environment.test.ts` — proves the bare bootstrap compiles (`mix deps.get`, `mix compile --warnings-as-errors`) and assets land where expected.
- `e2e/harness-structure.test.ts` — AGENTS.md/CLAUDE.md/lessons.md wiring, `@`-ref resolution, progressive disclosure chains.
- `e2e/hygiene.test.ts` — placeholder leakage scan, no `__KEY__` survives substitution.
- `e2e/discovery.test.ts` — discovery artifact seeding under `.ai/reference/`, `foundation-prompt.md` mutation.
- `e2e/app-add.test.ts` — per-app harness propagation (issue #8): init seeds `.ai/pns/templates/app/`, `pns app add` plants a new app + registers it, `pns validate` flags missing harness / templates and `--fix` backfills. Mutating cases run against an isolated `makeHarnessSandbox` copy, never `$SMOKE_DIR`.
- `e2e/lib/assertions.ts` — shared helpers: `getProjectDir`, `walkTextFiles` (excludes `.ai/pns/templates`), `assertNoPlaceholdersAnywhere`, `assertAtRefsResolve`, `assertCommandSucceeds`, `runCommand` (captures exit code), `makeHarnessSandbox`, the `bareAvailable()` / `discoAvailable()` skip-guards.
- `e2e/lib/constants.ts` — `BARE`, `DISCO` project vars and `PLACEHOLDER_KEYS`. **Mirror of `src/lib/template.ts` `TemplateVars` — keep both in sync.**
- `e2e/fixtures/expected-manifest.json` — golden file for the harness manifest.
- `fixtures/discovery-sample/` — input fixtures consumed by `--discovery-dir` during the disco bootstrap.

## Running tests

Tests are gated on env vars set by the smoke harness:

```bash
PNS_E2E=1 bun run smoke         # bootstraps and runs the full suite
bun run test:e2e                # against an already-populated $SMOKE_DIR
bun run test:e2e:bare           # subset that doesn't need SMOKE_DISCO_DIR
bun test tests/e2e/<file>.test.ts          # single file
bun test --test-name-pattern "..."         # single test
```

Each `describe`/`test` block uses `describe.skipIf(!bareAvailable())` (or disco) so the suite is silent — not failing — when env vars aren't set. **Always wrap a new test block in the appropriate skip-guard** or running `test:e2e:bare` will explode.

`SMOKE_DISCO_DIR=skip` is the explicit "I deliberately did not bootstrap disco" sentinel — `discoAvailable()` returns false, `discoSkipped()` returns true. Use the latter only if you specifically want to assert that disco was skipped.

## Writing a new test

1. Decide which bootstrap variant you need (bare, disco, or both) and pick the skip-guard.
2. Get the project context with `getProjectDir("SMOKE_BARE_DIR")` — gives you `{ root, starter }`.
3. Assert against `ctx.root` — never against `ctx.starter/src/templates/`. The whole point is to verify the *output*.
4. For "no placeholder leaked" assertions, use `assertNoPlaceholdersAnywhere(ctx.root, PLACEHOLDER_KEYS)`. Don't reimplement the walker.
5. For "every `@ref.md` resolves" checks, use `assertAtRefsResolve(ctx.root)`.

## Things that bite

- **`bun test` runs from the starter root**, not `tests/`. `findStarterRoot` in `assertions.ts` walks up from `cwd` looking for the right `package.json` — don't `cd tests/`.
- **`mix deps.get` is required before `mix compile`** in environment.test.ts — `phx.new` only writes `mix.exs`, not `_build/`. Bumping the timeout is fine; removing the deps.get is not.
- **The smoke harness exports `SMOKE_FOUNDATION_AFTER`** as a path to the post-mutation snapshot of `seed/foundation-prompt.md`. Tests that assert on the appended discovery section read from there — they do **not** read the live `seed/foundation-prompt.md`, which gets restored on `EXIT`.
- **Adding a new placeholder?** Extend `TemplateVars` in `src/lib/template.ts` AND `PLACEHOLDER_KEYS` in `tests/e2e/lib/constants.ts`. The hygiene test relies on the latter being complete.
- **Don't `cleanup` `$SMOKE_DIR` from a test.** Smoke owns the lifecycle (`PNS_E2E_KEEP=0` to clean on success). Tests that delete it break re-runnability.
