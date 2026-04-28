# seed/AGENTS.md

Scoped guide for `seed/` — prompt context for downstream GSD, **not** files that get copied wholesale into generated projects.

## Two categories of file

**Copied to `<target>/.planning/` by `step6OverlayHarness`:**

| File | Destination | Substitution? |
|------|-------------|---------------|
| `state-template.md` | `.planning/STATE.md` | yes — `__KEY__` placeholders |
| `config.json` | `.planning/config.json` | no — verbatim copy |

**Read by GSD as format references — NOT copied by `pns`:**

- `foundation-prompt.md` — default prompt for `gsd-sdk init`.
- `project-structure.md` — `PROJECT.md` format reference.
- `roadmap-structure.md` — `ROADMAP.md` format reference.
- `requirements-structure.md` — `REQUIREMENTS.md` format reference.
- `architecture-structure.md` — `ARCHITECTURE.md` format reference.
- `stack-structure.md` — `STACK.md` format reference.
- `pitfalls-structure.md` — `PITFALLS.md` format reference.

GSD reads these during its interactive workflow to produce output in the established Process Native format. **Don't add a copy step for them** — they exist to teach GSD the schema, not to ship as files.

## `foundation-prompt.md` is mutated at bootstrap time

`step7SeedDiscovery` (when `--discovery-dir` is provided) appends a domain context section to `seed/foundation-prompt.md` **in the starter repo itself** — not in the generated project. This is a real side-effect on the working tree.

`scripts/smoke.sh` snapshots `foundation-prompt.md` before the disco bootstrap and restores it on `EXIT`. **Any new code path that runs step 7 must do the same**, or you'll dirty the repo.

The "after" snapshot is exposed to the eval suite as `$SMOKE_FOUNDATION_AFTER` — used by tests that assert on the appended section.

## When to add a new seed file

- **Format reference for a new GSD-managed doc?** Drop a `<doc>-structure.md` here. No code change needed; GSD picks it up by convention.
- **A literal file that must land in `.planning/` of every generated project?** Add it AND extend `step6OverlayHarness` in [src/lib/steps.ts](../src/lib/steps.ts) to copy it. Decide whether it needs `__KEY__` substitution — `state-template.md` does, `config.json` doesn't.

## When NOT to use seed/

If the file should land outside `.planning/` (e.g. into the app code, `.ai/`, `.github/`, `assets/`), it belongs in [src/templates/](../src/templates/) — overlaid by `overlayTemplates`, with the upstream-first skip-if-exists rule.
