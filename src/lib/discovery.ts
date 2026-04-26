import * as fs from "node:fs";
import * as path from "node:path";
import { log } from "./log.js";

interface DiscoveryMapping {
  source: string;
  dest: string;
  description: string;
}

const DISCOVERY_MAPPINGS: DiscoveryMapping[] = [
  {
    source: "domain-model.md",
    dest: ".ai/reference/domain/DOMAIN-DISCOVERY.md",
    description: "Domain model from event storming",
  },
  {
    source: "gap-analysis.md",
    dest: ".ai/reference/domain/GAP-ANALYSIS.md",
    description: "Software audit and gap analysis",
  },
  {
    source: "integration-map.md",
    dest: ".ai/reference/tech/INTEGRATION-MAP.md",
    description: "IT infrastructure and integration points",
  },
  {
    source: "product-backlog.md",
    dest: ".ai/reference/domain/PRODUCT-BACKLOG.md",
    description: "Prioritized backlog from discovery",
  },
  {
    source: "milestone-plan.md",
    dest: ".ai/reference/domain/MILESTONE-PLAN.md",
    description: "Milestone definitions and migration strategy",
  },
];

export function seedDiscoveryArtifacts(
  discoveryDir: string,
  targetDir: string
): string[] {
  const seeded: string[] = [];

  for (const mapping of DISCOVERY_MAPPINGS) {
    const srcPath = path.join(discoveryDir, mapping.source);
    const destPath = path.join(targetDir, mapping.dest);

    if (!fs.existsSync(srcPath)) {
      log.warn(`Discovery file not found: ${mapping.source} (skipping)`);
      continue;
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
    log.success(`Seeded ${mapping.dest} — ${mapping.description}`);
    seeded.push(mapping.dest);
  }

  return seeded;
}

export function buildDomainContextSection(seeded: string[]): string {
  if (seeded.length === 0) return "";

  const fileList = seeded.map((f) => `- \`${f}\``).join("\n");

  return `

## Domain Context (from Phase 2: Process Mapping & IT Audit)

Discovery artifacts are available in \`.ai/reference/domain/\` and \`.ai/reference/tech/\`.
Review these files for domain events, bounded contexts, ubiquitous language, gap analysis,
integration architecture, and prioritized backlog before planning milestones.

Key files:
${fileList}

Use this domain knowledge to create milestones that address real business hotspots
and align phases with the bounded contexts identified during event storming.`;
}
