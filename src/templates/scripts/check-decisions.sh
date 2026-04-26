#!/usr/bin/env bash
set -uo pipefail

REQUIRED_FIELDS=(type number title status date authors)
VALID_STATUSES=(proposed accepted deprecated superseded)
VALID_TYPES=(adr pdr sdr)

ERRORS=0
WARNINGS=0

# Accept file list from positional args, or find all .md files in .decisions/
if [[ $# -gt 0 ]]; then
  FILES=("$@")
else
  FILES=()
  while IFS= read -r f; do
    FILES+=("$f")
  done < <(find .decisions -name "*.md" -not -path "*/templates/*" | sort)
fi

echo "========================================"
echo " Decision Record Compliance Report"
echo "========================================"
echo ""

# ── Per-file validation ──────────────────────────────────────────
for file in "${FILES[@]}"; do
  echo "Checking: $file"

  FRONTMATTER=$(sed -n '/^---$/,/^---$/p' "$file" | sed '1d;$d')

  if [[ -z "$FRONTMATTER" ]]; then
    echo "  ERROR: No YAML frontmatter found"
    ERRORS=$((ERRORS + 1))
    echo ""
    continue
  fi

  FILE_ERRORS=0

  for field in "${REQUIRED_FIELDS[@]}"; do
    if ! echo "$FRONTMATTER" | grep -qE "^${field}:"; then
      echo "  ERROR: Missing required field: $field"
      ERRORS=$((ERRORS + 1))
      FILE_ERRORS=$((FILE_ERRORS + 1))
    fi
  done

  STATUS=$(echo "$FRONTMATTER" | grep -E "^status:" | sed 's/status:[[:space:]]*//')
  if [[ -n "$STATUS" ]]; then
    VALID=false
    for valid_status in "${VALID_STATUSES[@]}"; do
      if [[ "$STATUS" == "$valid_status" ]]; then
        VALID=true
        break
      fi
    done
    if [[ "$VALID" == "false" ]]; then
      echo "  ERROR: Invalid status '$STATUS' (expected: proposed|accepted|deprecated|superseded)"
      ERRORS=$((ERRORS + 1))
      FILE_ERRORS=$((FILE_ERRORS + 1))
    fi
  fi

  TYPE=$(echo "$FRONTMATTER" | grep -E "^type:" | sed 's/type:[[:space:]]*//')
  if [[ -n "$TYPE" ]]; then
    VALID=false
    for valid_type in "${VALID_TYPES[@]}"; do
      if [[ "$TYPE" == "$valid_type" ]]; then
        VALID=true
        break
      fi
    done
    if [[ "$VALID" == "false" ]]; then
      echo "  ERROR: Invalid type '$TYPE' (expected: adr|pdr|sdr)"
      ERRORS=$((ERRORS + 1))
      FILE_ERRORS=$((FILE_ERRORS + 1))
    fi
  fi

  if [[ "$FILE_ERRORS" -eq 0 ]]; then
    echo "  OK"
  fi
  echo ""
done

# ── Numbering sequence check ────────────────────────────────────
echo "── Numbering Sequence ────────────────────────────────────"
echo ""

for type in "${VALID_TYPES[@]}"; do
  TYPE_UPPER=$(echo "$type" | tr '[:lower:]' '[:upper:]')
  TYPE_DIR=".decisions/$type"

  if [[ ! -d "$TYPE_DIR" ]]; then
    echo "  $TYPE_UPPER: directory not found"
    continue
  fi

  NUMBERS=()
  while IFS= read -r fname; do
    num=$(echo "$fname" | sed -n "s/.*${TYPE_UPPER}-\([0-9]\{1,\}\).*/\1/p" | head -1)
    if [[ -n "$num" ]]; then
      num=$((10#$num))
      NUMBERS+=("$num")
    fi
  done < <(ls "$TYPE_DIR" 2>/dev/null)

  if [[ "${#NUMBERS[@]}" -eq 0 ]]; then
    echo "  $TYPE_UPPER: 0 records"
    continue
  fi

  IFS=$'\n' SORTED=($(printf '%s\n' "${NUMBERS[@]}" | sort -n)); unset IFS

  EXPECTED=1
  for num in "${SORTED[@]}"; do
    if [[ "$num" -ne "$EXPECTED" ]]; then
      echo "  WARNING: ${TYPE_UPPER} numbering gap: expected $EXPECTED, found $num"
      WARNINGS=$((WARNINGS + 1))
      EXPECTED=$((num + 1))
    else
      EXPECTED=$((EXPECTED + 1))
    fi
  done

  LAST_IDX=$(( ${#SORTED[@]} - 1 ))
  echo "  ${TYPE_UPPER}: ${#NUMBERS[@]} records, sequence 1-${SORTED[$LAST_IDX]}"
done

echo ""
echo "========================================"
echo " Results: $ERRORS errors, $WARNINGS warnings"
echo "========================================"

exit 0
