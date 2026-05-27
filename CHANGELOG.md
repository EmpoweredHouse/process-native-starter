# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Step 3 of the bootstrap pipeline now installs GSD via `npx @opengsd/get-shit-done-redux@latest` (was `npx get-shit-done-cc@latest`). Updated in `src/lib/steps.ts`, `README.md`, `docs/pns-init-design.md`, and `src/AGENTS.md`.

## [0.1.0]

- Initial release of the `pns` CLI: 10-step Phoenix umbrella bootstrap with GSD, Accrete, skills, harness overlay, and optional discovery seeding.
- Tier-2 smoke harness and e2e eval suite (`scripts/smoke.sh`, `tests/e2e/`).
- Per-app `AGENTS.md` / `CLAUDE.md` overlays for backend and web.
- `--foundation-prompt` flag and Phoenix installer prerequisite check.
