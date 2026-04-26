#!/usr/bin/env bash
set -uo pipefail

echo "========================================"
echo " Dependency Currency Report"
echo "========================================"
echo ""

# ── Hex Packages ─────────────────────────────────────────────────
echo "── Hex Packages ──────────────────────────────────────────"
echo ""

# Collect pinned Hex packages from all mix.exs files
PINNED_HEX=()
PINNED_REASONS=()

for mixfile in mix.exs apps/*/mix.exs; do
  if [[ -f "$mixfile" ]]; then
    while IFS= read -r line; do
      pkg=$(echo "$line" | grep -oE '\{:[a-z_]+' | sed 's/{://')
      reason=$(echo "$line" | grep -oP '# pinned: \K.*')
      if [[ -n "$pkg" && -n "$reason" ]]; then
        PINNED_HEX+=("$pkg")
        PINNED_REASONS+=("$reason")
        echo "  [PINNED] $pkg -- $reason"
      fi
    done < <(grep '# pinned:' "$mixfile" 2>/dev/null)
  fi
done

if [[ "${#PINNED_HEX[@]}" -gt 0 ]]; then
  echo ""
fi

# Run mix hex.outdated and filter results
HEX_OUTPUT=$(mix hex.outdated --all 2>/dev/null || true)
OUTDATED_LINES=$(echo "$HEX_OUTPUT" | grep -E "Update (possible|not possible)" || true)

if [[ -n "$OUTDATED_LINES" ]]; then
  FOUND_OUTDATED=false
  while IFS= read -r line; do
    pkg_name=$(echo "$line" | awk '{print $1}')

    is_pinned=false
    if [[ "${#PINNED_HEX[@]}" -gt 0 ]]; then
      for pinned in "${PINNED_HEX[@]}"; do
        if [[ "$pkg_name" == "$pinned" ]]; then
          is_pinned=true
          break
        fi
      done
    fi

    if [[ "$is_pinned" == "false" ]]; then
      echo "  $line"
      FOUND_OUTDATED=true
    fi
  done <<< "$OUTDATED_LINES"

  if [[ "$FOUND_OUTDATED" == "false" ]]; then
    echo "  All Hex packages are current."
  fi
else
  echo "  All Hex packages are current."
fi

echo ""

# ── npm Packages ─────────────────────────────────────────────────
echo "── npm Packages ──────────────────────────────────────────"
echo ""

ASSETS_DIR="__ASSETS_DIR__"

if [[ -d "$ASSETS_DIR" ]]; then
  cd "$ASSETS_DIR"

  if [[ -f "pinned-deps.json" ]]; then
    PINNED_NPM=$(jq -r 'to_entries[] | "  [PINNED] \(.key) -- \(.value)"' pinned-deps.json 2>/dev/null || true)
    if [[ -n "$PINNED_NPM" ]]; then
      echo "$PINNED_NPM"
      echo ""
    fi
  fi

  npm outdated --long 2>/dev/null || true
else
  echo "  npm assets directory not found: $ASSETS_DIR"
fi

echo ""
echo "========================================"
echo " Run 'mix deps.update --all' and 'npm update' to update"
echo "========================================"

exit 0
