# AI Harness Architecture

Engineering harness for the __PRODUCT_NAME__ platform. Provides progressive disclosure, layered guidance, and validation tooling for AI-assisted development.

## Core Principles

**Progressive Disclosure** — Load context incrementally as needed, not all at once.
**Separation of Concerns** — Clear boundaries between AI context, business reference, decisions, and planning.
**Living Documentation** — Lessons learned feed back into the harness, improving over time.
**Validation by Default** — Structure is validated automatically to prevent drift.

## Architecture Layers

### Layer 1: Entry Points (CLAUDE.md)

**Purpose**: Minimal delegation files that trigger context loading.

**Pattern**: `@AGENTS.md` reference that delegates to the appropriate AGENTS.md file.

**Locations**:
- `/CLAUDE.md` → delegates to root AGENTS.md (task router)
- `/apps/__OTP_APP__/CLAUDE.md` → delegates to root AGENTS.md (bridge pattern)
- `/apps/__OTP_APP_WEB__/CLAUDE.md` → delegates to root AGENTS.md (bridge pattern)
- `/.ai/CLAUDE.md` → delegates to `.ai/AGENTS.md` (harness entry)

**Rule**: CLAUDE.md files contain ONLY `@AGENTS.md` reference, nothing else.

**Example**:
```markdown
# __PRODUCT_NAME__

@AGENTS.md
```

### Layer 2: Task Routers (Root AGENTS.md)

**Purpose**: Map user tasks to appropriate guides and provide project-wide conventions.

**Location**: `/AGENTS.md`

**Contents**:
- **Before Writing Code** — Pre-flight checklist
- **How to Work** — Subagent usage patterns
- **Task Router** — Table mapping tasks to guides
- **Umbrella Map** — Project structure overview
- **Reference Modules** — Canonical examples to copy
- **Documentation Structure** — Navigation to deeper context
- **Conventions** — Commits, naming, MECE, Read-before-edit
- **Critical Rules** — Architecture, testing, security, quality
- **Key Commands** — Development, testing, linting, database
- **Documentation** — When to create ADR/PDR, update lessons
- **Self-Improvement** — How to add lessons and promote patterns

**Rule**: Root AGENTS.md is comprehensive (200-250 lines) with clear task routing.

**Task Router Pattern**:
```markdown
| Task | Guide(s) |
|------|----------|
| Backend context, schema, migration | `apps/__OTP_APP__/AGENTS.md` |
| Frontend component, page, hook | `apps/__OTP_APP_WEB__/AGENTS.md` |
| Multi-context feature | Both app guides + root planning |
| Architecture decision | Read existing `.decisions/adr/`, create new if needed |
```

### Layer 3: Technology-Specific Guides (App AGENTS.md)

**Purpose**: Deep, technology-specific patterns for backend and frontend development.

**Locations**:
- `/apps/__OTP_APP__/AGENTS.md` — Backend (Elixir/Phoenix/Ecto)
- `/apps/__OTP_APP_WEB__/AGENTS.md` — Frontend (LiveView/React/TypeScript)

**Contents** (Backend):
- Umbrella structure
- Context boundaries (domain list)
- Context function signatures (tagged tuples)
- Schema patterns (fields, validations, associations)
- Migration patterns (additive-only)
- Error handling (Railway-oriented)
- Testing patterns (DataCase, factories)
- Query patterns (location scoping)
- Reference modules to copy

**Contents** (Frontend):
- Directory structure
- Architecture (LiveView + LiveReact data flow)
- LiveView patterns (mount, handle_event, assign props)
- React patterns (components, hooks, event contracts)
- i18n patterns (translation keys, locale detection)
- Testing patterns (Vitest, RTL, LiveReact mocks)
- Reference modules to copy

**Rule**: App AGENTS.md files are comprehensive (250-400 lines) with actionable patterns.

### Layer 4: Harness Context (.ai/)

**Purpose**: Progressive disclosure of architecture, domain knowledge, design system, and technical documentation.

**Structure**:
```
.ai/
├── CLAUDE.md                    # Entry point
├── AGENTS.md                    # Harness guide (delegates to reference/)
├── README.md                    # Harness overview
├── lessons.md                   # Living lessons
└── reference/
    ├── AGENTS.md                # Reference overview
    ├── domain/AGENTS.md         # Domain knowledge guide
    ├── design/AGENTS.md         # Design system guide
    └── tech/AGENTS.md           # Technical docs guide
```

**Progressive Disclosure Chain**:
1. `.ai/CLAUDE.md` → `.ai/AGENTS.md`
2. `.ai/AGENTS.md` → `README.md`, `lessons.md`, `reference/AGENTS.md`
3. `reference/AGENTS.md` → subdirectory AGENTS.md files
4. Subdirectory AGENTS.md → specific documents (ARCHITECTURE.md, STACK.md, etc.)

**Rule**: Each layer provides appropriate depth without duplication.

**AGENTS.md Pattern**:
```markdown
# [Category Name]

[One-line description]

## When to Use

- [Use case 1]
- [Use case 2]

## Documents

@DOCUMENT-1.md - [Brief description]
@DOCUMENT-2.md - [Brief description]
```

### Layer 5: Reference Documentation (.ai/reference/)

**Purpose**: Deep technical content loaded on-demand via progressive disclosure.

**Categories**:

**Domain** (`reference/domain/`):
- `DOMAIN-DISCOVERY.md` — DDD artifacts, bounded contexts, ubiquitous language
- `PRODUCT-BACKLOG.md` — User stories, acceptance criteria

**Design** (`reference/design/`):
- `DESIGN-SYSTEM.md` — Colors, typography, components
- `BRAND-GUIDELINES.md` — Voice, tone, positioning

**Tech** (`reference/tech/`):
- `ARCHITECTURE.md` — Phoenix + LiveView + LiveReact patterns
- `STACK.md` — Technology stack, versions, dependencies
- `PITFALLS.md` — Known issues, gotchas, anti-patterns
- `FRONTEND-TESTING-STRATEGY.md` — Vitest + RTL patterns
- `HARNESS-ARCHITECTURE.md` — This document

**Rule**: Reference docs are comprehensive (500-2000 lines) with deep technical detail.

### Layer 6: Living Lessons (.ai/lessons.md)

**Purpose**: Capture recurring patterns and anti-patterns for session start awareness.

**Structure** (per lesson):
```markdown
## [Lesson Title]

**Context**: [When/where this applies]
**Problem**: [What went wrong or what pattern was discovered]
**Rule**: [Actionable guidance to follow]
**Applies to**: [Files, modules, or areas where this rule applies]
```

**Rule**: Add lessons immediately after discovering anti-patterns or non-obvious patterns.

**Promotion Path**: Universal lessons get promoted to app AGENTS.md or root AGENTS.md.

### Layer 7: Skills (.claude/skills/)

**Purpose**: Invocable patterns for testing, review, and specialized workflows.

**Skill Structure**:
```
.claude/skills/{skill-name}/
├── SKILL.md              # Skill implementation
└── references/           # Supporting files (optional)
    └── checklist.md
```

**Rule**: Skills reference harness context before executing (e.g., review loads AGENTS.md).

### Layer 8: Validation (scripts/)

**Purpose**: Automated validation of harness structure integrity.

**Scripts**:
- `scripts/validate-harness.sh` — Validate @ references, progressive disclosure chains, AGENTS.md structure

**Validation Checks**:
1. All `@file.md` references resolve to existing files
2. Progressive disclosure chains are complete (no broken links)
3. AGENTS.md files follow consistent structure

**Rule**: Run validation before committing harness changes.

## Data Flow Patterns

### Auto-Loading (Bridge Pattern)

**Trigger**: User opens a file in `apps/__OTP_APP__/`

**Flow**:
1. VSCode loads `apps/__OTP_APP__/CLAUDE.md`
2. `@../../AGENTS.md` reference loads root AGENTS.md
3. Root AGENTS.md provides backend-specific context via task router
4. User can follow to `apps/__OTP_APP__/AGENTS.md` for deep patterns

### Progressive Disclosure (On-Demand Loading)

**Trigger**: User needs domain knowledge for feature planning

**Flow**:
1. Start at `.ai/CLAUDE.md`
2. Follow to `.ai/AGENTS.md`
3. Navigate to `reference/AGENTS.md`
4. Select `domain/AGENTS.md`
5. Load specific documents

### Task Routing (Decision Tree)

**Trigger**: User says "implement backend context for services"

**Flow**:
1. Root AGENTS.md task router identifies: "Backend context" → `apps/__OTP_APP__/AGENTS.md`
2. Backend AGENTS.md provides context creation pattern
3. User copies from reference module
4. Checks `.ai/lessons.md` for known anti-patterns
5. Implements following established patterns

## Maintenance Patterns

### Adding New Lessons

**When**: After fixing a mistake or discovering a non-obvious pattern

**Steps**:
1. Add lesson to `.ai/lessons.md` with Context/Problem/Rule/Applies-to
2. If universally important, promote to relevant AGENTS.md file
3. If enforceable, create Credo/ESLint rule instead of documenting

### Updating Reference Documentation

**When**: Architecture changes, new patterns emerge, or technology upgrades

**Steps**:
1. Update relevant reference doc (ARCHITECTURE.md, STACK.md, PITFALLS.md)
2. Verify AGENTS.md references are still accurate
3. Run `pns validate` to catch broken links
4. Update root AGENTS.md task router if new guides added

### Adding New Skills

**When**: Recurring workflow needs automation or invocable pattern

**Steps**:
1. Create `.claude/skills/{skill-name}/SKILL.md`
2. Follow existing skill patterns (load context, execute, summarize)
3. Test skill invocation: `/{skill-name} [args]`
4. Document in root AGENTS.md task router

## Validation Rules

### @ Reference Resolution
**Rule**: All `@file.md` references must resolve to existing files.
**Fix**: Update reference or create missing file.

### Progressive Disclosure Integrity
**Rule**: Progressive disclosure chains must be complete (no dead ends).
**Fix**: Add missing AGENTS.md files or document why chain terminates.

### AGENTS.md Structure Consistency
**Rule**: All AGENTS.md files follow consistent structure.
**Required Sections** (for reference/ subdirectories): Title, "When to Use", "Documents" with @ references.

## Meta-Documentation

**This document** is part of the harness it describes. It lives at `.ai/reference/tech/HARNESS-ARCHITECTURE.md`.

**When to read**: When contributing to the harness, troubleshooting structure issues, or planning harness evolution.

**Related documents**:
- `.ai/README.md` — Overview of harness components
- `.ai/AGENTS.md` — Entry point for progressive disclosure
