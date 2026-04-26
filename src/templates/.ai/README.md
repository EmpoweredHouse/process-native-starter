# AI Harness — __PRODUCT_NAME__

Engineering harness for AI-assisted development on the __PRODUCT_NAME__ platform.

## Structure

```
.ai/
├── CLAUDE.md          ← Entry point (delegates to AGENTS.md)
├── AGENTS.md          ← This guide (progressive disclosure hub)
├── README.md          ← Harness overview (you are here)
├── lessons.md         ← Recurring patterns and anti-patterns
└── reference/
    ├── AGENTS.md      ← Reference document index
    ├── domain/
    │   └── AGENTS.md  ← Domain knowledge documents
    ├── design/
    │   └── AGENTS.md  ← Design system documents
    └── tech/
        ├── AGENTS.md  ← Technical reference documents
        ├── HARNESS-ARCHITECTURE.md  ← This harness's own architecture
        └── FRONTEND-TESTING-STRATEGY.md  ← React testing patterns
```

## How It Works

### Progressive Disclosure
Context loads incrementally — Claude reads entry points first, then follows `@` references deeper only when needed. This prevents context window bloat.

### Chain
1. `CLAUDE.md` → `@AGENTS.md` (task router with conventions)
2. `.ai/CLAUDE.md` → `.ai/AGENTS.md` → `README.md` + `lessons.md` + `reference/`
3. `reference/AGENTS.md` → subdirectory AGENTS.md files → individual documents

### Components

| Component | Purpose | When Loaded |
|-----------|---------|-------------|
| `CLAUDE.md` (root) | Project identity + task router | Always (auto-loaded by Claude) |
| `AGENTS.md` (root) | Conventions, critical rules, key commands | Always (referenced from CLAUDE.md) |
| `.ai/CLAUDE.md` | Harness entry point | When exploring AI harness |
| `.ai/AGENTS.md` | Progressive disclosure hub | When exploring AI harness |
| `.ai/README.md` | Harness overview (this file) | When understanding harness architecture |
| `.ai/lessons.md` | Anti-patterns and gotchas | Before writing code |
| `.ai/reference/` | Deep reference documents | When needing specific domain/tech context |

### Validation

Run the harness validator to check structure integrity:

```bash
pns validate
# or
bash scripts/validate-harness.sh
```

Validates: `@` reference resolution, progressive disclosure chains, AGENTS.md structure, CLAUDE.md delegation pattern, lessons.md format.

## Usage Patterns

### Before Writing Code
1. Read `CLAUDE.md` → `AGENTS.md` for conventions and critical rules
2. Check `.ai/lessons.md` for known anti-patterns
3. Check `.decisions/` for relevant architectural/product decisions

### When Adding Features
1. Follow the Task Router in root `AGENTS.md`
2. Load relevant app-level `AGENTS.md` for patterns
3. Check reference documents for domain/tech context

### When Something Goes Wrong
1. Check `.ai/lessons.md` — someone may have hit this before
2. After fixing, add a new lesson with Context/Problem/Rule/Applies-to format
