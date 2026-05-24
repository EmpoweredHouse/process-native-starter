#!/usr/bin/env bash
# Tier-2 E2E smoke harness for `pns init`.
#
# Bootstraps two projects (bare + with discovery) into a temp dir, then runs
# the bun-test eval suite under tests/e2e/ against both.
#
# Gated behind PNS_E2E=1 to prevent accidental long runs (it shells out to
# mix phx.new, GSD, Accrete, npx skills add — needs network and ~3-5 min).
#
# Usage:
#   PNS_E2E=1 bun run smoke
#
# Optional env:
#   PNS_E2E_KEEP=0   Clean $SMOKE_DIR on success (default: keep for inspection).
#   PNS_E2E_BARE_ONLY=1   Skip the discovery bootstrap (faster iteration).
#
# Exit 0 = all evals passed. Non-zero = first failing stage; tail of relevant
# log is printed. Logs and generated projects are kept under $SMOKE_DIR for
# inspection.

set -euo pipefail

if [[ "${PNS_E2E:-}" != "1" ]]; then
  cat <<'EOF' >&2
[smoke] Refusing to run without PNS_E2E=1.

This harness runs the full `pns init` bootstrap end-to-end. It hits the
network (Hex.pm, GitHub for skills, npm registry), takes ~3-5 minutes, and
leaves a generated project under /tmp for inspection.

To run:
  PNS_E2E=1 bun run smoke
EOF
  exit 0
fi

STARTER_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$STARTER_ROOT"

log() { printf '\033[1;34m[smoke]\033[0m %s\n' "$*"; }
err() { printf '\033[1;31m[smoke]\033[0m %s\n' "$*" >&2; }

# ---------------------------------------------------------------------------
# 1. Prerequisites — fail fast with a readable message.
# ---------------------------------------------------------------------------
log "checking prerequisites..."
missing=0
for cmd in elixir mix bun node git psql; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    err "missing: $cmd"
    missing=$((missing + 1))
  fi
done
if [[ $missing -gt 0 ]]; then
  err "$missing prerequisite(s) missing — see QUICKSTART.md for install instructions"
  exit 1
fi
log "prerequisites OK"

# ---------------------------------------------------------------------------
# 2. Build the CLI fresh — tests invoke dist/index.js.
# ---------------------------------------------------------------------------
log "building CLI..."
bun install >/dev/null
bun run build >/dev/null
log "CLI built at dist/index.js"

# ---------------------------------------------------------------------------
# 3. Snapshot seed/foundation-prompt.md (step7SeedDiscovery mutates it).
#    We restore it on EXIT so a tier-2 run never leaves the starter dirty.
# ---------------------------------------------------------------------------
SMOKE_DIR="$(mktemp -d -t pns-smoke-XXXXXX)"
SNAPSHOT_BEFORE="$SMOKE_DIR/foundation-prompt.before.md"
SNAPSHOT_AFTER="$SMOKE_DIR/foundation-prompt.after.md"
cp seed/foundation-prompt.md "$SNAPSHOT_BEFORE"

cleanup() {
  local exit_code=$?
  # Always restore the foundation prompt so the starter stays clean.
  if [[ -f "$SNAPSHOT_BEFORE" ]]; then
    cp "$SNAPSHOT_BEFORE" "$STARTER_ROOT/seed/foundation-prompt.md"
  fi
  if [[ "${PNS_E2E_KEEP:-1}" == "0" && $exit_code -eq 0 ]]; then
    rm -rf "$SMOKE_DIR"
    log "cleaned up $SMOKE_DIR"
  else
    log "artifacts at $SMOKE_DIR"
  fi
  exit $exit_code
}
trap cleanup EXIT

log "scratch dir: $SMOKE_DIR"

# ---------------------------------------------------------------------------
# 4. Bootstrap coffee-bare (no discovery).
# ---------------------------------------------------------------------------
SMOKE_BARE_DIR="$SMOKE_DIR/northwind-coffee"
log "bootstrapping coffee-bare into $SMOKE_BARE_DIR..."
log "(streaming output; full log at $SMOKE_DIR/bare.log)"
# tee mirrors output to the terminal so any unexpected interactive prompt is
# visible. </dev/null on stdin closes it — if a tool tries to read input,
# it errors out instead of hanging silently.
if ! node "$STARTER_ROOT/dist/index.js" init \
  --project-slug northwind-coffee \
  --otp-app northwind_coffee \
  --module-name NorthwindCoffee \
  --product-name "Northwind Coffee" \
  --client-name "Northwind Coffee Roasters" \
  --default-locale en \
  --target-dir "$SMOKE_BARE_DIR" \
  </dev/null 2>&1 | tee "$SMOKE_DIR/bare.log"; then
    err "bare bootstrap failed — tail of $SMOKE_DIR/bare.log:"
    tail -n 40 "$SMOKE_DIR/bare.log" >&2
    exit 1
fi
log "coffee-bare ready"

# ---------------------------------------------------------------------------
# 5. Bootstrap coffee-disco (with discovery).
# ---------------------------------------------------------------------------
if [[ "${PNS_E2E_BARE_ONLY:-0}" == "1" ]]; then
  log "PNS_E2E_BARE_ONLY=1 set, skipping disco bootstrap"
  export SMOKE_DISCO_DIR=skip
else
  SMOKE_DISCO_DIR="$SMOKE_DIR/northwind-coffee-disco"
  log "bootstrapping coffee-disco into $SMOKE_DISCO_DIR..."
  log "(streaming output; full log at $SMOKE_DIR/disco.log)"
  if ! node "$STARTER_ROOT/dist/index.js" init \
    --project-slug northwind-coffee-disco \
    --otp-app northwind_coffee_disco \
    --module-name NorthwindCoffeeDisco \
    --product-name "Northwind Coffee" \
    --client-name "Northwind Coffee Roasters" \
    --default-locale en \
    --discovery-dir "$STARTER_ROOT/tests/fixtures/discovery-sample" \
    --target-dir "$SMOKE_DISCO_DIR" \
    </dev/null 2>&1 | tee "$SMOKE_DIR/disco.log"; then
      err "disco bootstrap failed — tail of $SMOKE_DIR/disco.log:"
      tail -n 40 "$SMOKE_DIR/disco.log" >&2
      exit 1
  fi
  cp "$STARTER_ROOT/seed/foundation-prompt.md" "$SNAPSHOT_AFTER"
  export SMOKE_DISCO_DIR
  export SMOKE_FOUNDATION_AFTER="$SNAPSHOT_AFTER"
  log "coffee-disco ready"
fi

# ---------------------------------------------------------------------------
# 6. Run eval suite.
# ---------------------------------------------------------------------------
export SMOKE_BARE_DIR
log "running eval suite..."
START=$(date +%s)
if bun test tests/e2e/; then
  ELAPSED=$(( $(date +%s) - START ))
  log "PASS — evals green in ${ELAPSED}s"
  exit 0
else
  err "FAIL — see test output above; artifacts at $SMOKE_DIR"
  exit 1
fi
