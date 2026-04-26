# Discovery Sample — Northwind Coffee Roasters

**Fictional. For testing only.**

This directory is the input to `pns init --discovery-dir` used by the tier-2
smoke harness. It models the deliverables a Process Native Phase 2
engagement (Process Mapping & IT Audit) would produce for a fictional
client: **Northwind Coffee Roasters**, a regional wholesale coffee roastery
in Portland, OR that ships beans to ~80 cafés and is replacing a tangle of
Google Sheets, email orders, and a 12-year-old QuickBooks instance.

## Files

| File | Maps to (in generated project) |
|---|---|
| `domain-model.md` | `.ai/reference/domain/DOMAIN-DISCOVERY.md` |
| `gap-analysis.md` | `.ai/reference/domain/GAP-ANALYSIS.md` |
| `integration-map.md` | `.ai/reference/tech/INTEGRATION-MAP.md` |
| `product-backlog.md` | `.ai/reference/domain/PRODUCT-BACKLOG.md` |
| `milestone-plan.md` | `.ai/reference/domain/MILESTONE-PLAN.md` |

Mapping is defined in [src/lib/discovery.ts](../../../src/lib/discovery.ts).

## Why a real-feeling scenario?

A trivial fixture (`echo "# Domain Model"`) proves the *copy* works but
exercises nothing about whether realistic discovery content lands correctly
or enriches the foundation prompt sensibly. This sample doubles as a
reference example of what Phase 2 deliverables look like.

Names, products, and integrations are invented. Any resemblance to a real
roastery is coincidental.
