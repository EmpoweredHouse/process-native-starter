/**
 * Helpers for idempotently editing the root AGENTS.md — inserting Task Router
 * and Umbrella Map rows when a new umbrella app is registered.
 */

/**
 * Insert `newRow` at the end of the first markdown table that follows the
 * heading matched by `headingRegex`. Idempotent: if any existing row in that
 * table already contains `dedupeMarker`, the content is returned unchanged.
 *
 * Throws if the heading or its table cannot be located.
 */
export function insertTableRow(
  content: string,
  headingRegex: RegExp,
  newRow: string,
  dedupeMarker: string
): string {
  const lines = content.split("\n");

  const headingIdx = lines.findIndex((l) => headingRegex.test(l));
  if (headingIdx === -1) {
    throw new Error(`Could not find heading matching ${headingRegex} in AGENTS.md`);
  }

  // Find the table: the first run of consecutive lines starting with "|"
  // after the heading, stopping if we hit the next "## " heading first.
  let tableStart = -1;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("|")) {
      tableStart = i;
      break;
    }
    if (/^##\s/.test(lines[i])) break;
  }
  if (tableStart === -1) {
    throw new Error(`Could not find a table under the heading in AGENTS.md`);
  }

  let tableEnd = tableStart;
  for (let i = tableStart; i < lines.length; i++) {
    if (lines[i].trim().startsWith("|")) {
      tableEnd = i;
    } else {
      break;
    }
  }

  // Idempotency: skip if a row for this app already exists in the table.
  for (let i = tableStart; i <= tableEnd; i++) {
    if (lines[i].includes(dedupeMarker)) return content;
  }

  lines.splice(tableEnd + 1, 0, newRow);
  return lines.join("\n");
}

/**
 * Extract the text of the "## Umbrella Map" section (heading line through the
 * line before the next "## " heading, or end of file). Returns null if the
 * section is absent.
 */
export function umbrellaMapSection(content: string): string | null {
  const lines = content.split("\n");
  const start = lines.findIndex((l) => /^##\s+Umbrella Map\b/.test(l));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n");
}
