# docs/AGENTS.md

Scoped guide for `docs/`.

## Layout

- `Process Native Software Blueprint/` — **git submodule** pointing at `git@github.com:appunite/appunite-process-native-software.git`. Service-delivery methodology shared across all Process Native projects.
- `features/` — PRDs and design notes for this starter's own features (e.g. `PRD-1-tier2-smoke-and-eval-suite.md`).

## Submodule rules

- **CI does not check it out.** Commit `80dcd21 ci: drop submodule checkout from smoke test` removed it from the workflow. Don't add it back without a reason — the smoke test doesn't need it, and it slows things down.
- **Local clones may or may not have it.** Treat the path as optional. If you need to read blueprint content programmatically, guard with `fs.existsSync`.
- **Updating the submodule** is intentional and rare. Use `git submodule update --remote` only when bumping the pinned commit, and commit the bump explicitly.
- **Don't add files inside the submodule from this repo.** Changes there belong upstream in `appunite/appunite-process-native-software`.

## `docs/features/` — PRD conventions

PRDs follow the naming pattern `PRD-<n>-<slug>.md`. They document feature decisions for the starter itself (not for projects bootstrapped by it). The tier-2 smoke-and-eval PRD is the existing example — match its tone and structure when adding new PRDs:

- Problem framing → goals → non-goals → design → testing/rollout.
- Reference concrete file paths, not abstractions.
- If the PRD describes harness changes, link to the affected file in [src/templates/](../src/templates/) or [seed/](../seed/).
