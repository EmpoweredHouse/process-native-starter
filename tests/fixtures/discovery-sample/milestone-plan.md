# Milestone Plan — Northwind Coffee Roasters

**Source:** Phase 2 milestone workshop, 2026-03-18
**Status:** Proposed; subject to refinement during foundation milestone planning in GSD
**Engagement model:** 6-day sprints, demo on Friday, retro Monday

---

## Milestone Sequence

```
   M1: Order Intake MVP   ───▶   M2: Roast & Fulfillment   ───▶   M3: Billing & Reporting
   ~6 weeks                       ~5 weeks                          ~4 weeks
```

Sequencing reflects business priority (orders first), the dependency
graph (Fulfillment depends on confirmed orders, Billing depends on
shipments), and the desire to ship something real to one pilot café in
each milestone.

---

## M1 — Order Intake MVP

**Goal:** A pilot café places, sees, and pays for a real order without
operations rekeying anything in QuickBooks.

**Pilot:** Bridgetown Coffee (Northwind's biggest single customer; ~15
orders/month). Bridgetown's owner has agreed to be the alpha partner.

**Stories in scope:** S-01, S-02, S-03, S-08, S-09, S-10. (Order Intake
core + Billing happy path + Café Directory.)

**Success criteria:**
- Bridgetown places ≥ 4 orders end-to-end via the portal in week 6.
- Zero re-keying into QuickBooks for those orders.
- All four orders ship on time (no SLA misses introduced by the system).

**Out of scope:**
- Roast plan UI for roastmaster (handled by current paper process; M2).
- Mobile pick list (paper packing slips persist; M2).
- Standing orders (M3).

**Risks:**
- QuickBooks OAuth refresh: requires runbook before go-live.
- Bridgetown's owner is the alpha tester; if she's traveling weeks 5–6
  the milestone slips.

---

## M2 — Roast & Fulfillment

**Goal:** Roastmaster runs the daily roast from the system; pickers pick
from mobile; labels print automatically.

**Depends on:** M1 (orders and café data must exist in the system).

**Stories in scope:** S-04, S-05, S-06, S-07, S-11, S-13. (Roast
Scheduling + Fulfillment + green inventory shortfall warnings.)

**Success criteria:**
- Roastmaster's morning planning time drops from ~45 minutes to ≤ 10.
- Zero paper packing slips for two consecutive weeks.
- Green inventory variance ≤ 5% of physical count at month-end.

**Out of scope:**
- Cupping notes (M3).
- Split shipments (parked).

**Risks:**
- Roastmaster adoption — predecessor used paper for 11 years; current
  roastmaster has expressed skepticism. Mitigation: shadowing during
  M2 week 1, design review with roastmaster before week 3.
- Tablet hardware: roastery is hot, dusty, oily. Need a rugged tablet
  case spec'd before week 4.

---

## M3 — Billing & Reporting

**Goal:** Bookkeeping is hands-off for happy-path orders; ops manager
has the reports she needs to run the business.

**Depends on:** M1 (invoices), M2 (shipments).

**Stories in scope:** S-12 (saved cart), S-14 (reconciliation queue),
S-15 (standing orders), reporting (cohort revenue, café aging, roast
yield by origin).

**Success criteria:**
- Bookkeeper time on AR drops from ~22 hr/week to ≤ 4 hr/week
  (reconciliation queue + month-end close only).
- Standing orders auto-place for ≥ 20 cafés.
- Three operational reports live: café aging, weekly revenue by origin,
  green turnover.

**Out of scope:**
- Multi-currency (parked).
- Cupping/QC trace (deferred to a possible M4).

**Risks:**
- Standing orders introduce a new aggregate (`OrderTemplate`) — schedule
  domain modeling spike before week 1.
