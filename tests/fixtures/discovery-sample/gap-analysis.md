# Gap Analysis — Northwind Coffee Roasters

**Engagement:** Phase 2 — Process Mapping & IT Audit
**Period observed:** 2026-02-14 to 2026-03-10 (4 weeks of operations shadowing)
**Method:** Process observation, semi-structured interviews (n=8), system audit, week-in-the-life of operations manager

---

## Summary

Eight gaps surfaced during the audit. Three are P0 (block the M1 launch
or carry significant business risk if unaddressed), four are P1 (worth
solving in M1 if effort permits, otherwise M2), one is P2 (parking lot).

Severity considers business impact and recurrence frequency. Effort is a
T-shirt estimate against the engineering harness (Phoenix + LiveReact).

| ID | Gap | Severity | Effort | Priority |
|---|---|---|---|---|
| G-1 | Manual roast batching from email orders | High | M | P0 |
| G-2 | No real-time green inventory visibility | High | M | P0 |
| G-3 | Duplicate data entry into QuickBooks | High | S | P0 |
| G-4 | No SLA tracking on confirmed orders | Med | S | P1 |
| G-5 | Paper packing slips, hand-typed shipping labels | Med | S | P1 |
| G-6 | Café credit checks done by memory | Med | S | P1 |
| G-7 | Standing orders re-entered manually each week | Med | M | P1 |
| G-8 | No cupping/QC trace from batch to delivered bean | Low | L | P2 |

---

## G-1 — Manual roast batching (P0)

**What we observed:** Roastmaster opens 30+ emails each evening, prints
them, sorts by bean origin into manila folders, then calculates the next
day's roast schedule on a yellow legal pad. Two batches were missed in
the audit period because emails were buried in the inbox.

**Why it persists:** Roastmaster's predecessor used the same workflow
for 11 years. The roastmaster is uncomfortable with the QuickBooks
order screen ("too many fields I don't need").

**Cost of inaction:** Each missed roast = ~$1,200 in expedited shipping
or a comped order. We saw 2 in 4 weeks.

**M1 target:** Confirmed orders auto-aggregate into a daily roast plan
view, scoped to roastmaster's needs only (origin, weight, due-by date).

---

## G-2 — Green inventory visibility (P0)

**What we observed:** Green beans live in 40-lb burlap sacks in the back
warehouse. Operations manager keeps a hand-tally on a clipboard updated
"when I remember." During the audit we found discrepancies of 80–120 lb
between clipboard and physical count for two origins.

**Why it persists:** No one is paid to count beans. The clipboard
predates the current ops manager.

**Cost of inaction:** Order Intake confirms orders the roastery cannot
fulfill because green is short. Caught at roast time = expedited green
purchase at 2–3× cost. Saw $3,400 in expedited green over 4 weeks.

**M1 target:** Each green delivery posts to a system of record on
receipt; each `RoastBatchCompleted` decrements available green by the
batch weight × 1.18 (roast loss factor).

---

## G-3 — Duplicate QuickBooks entry (P0)

**What we observed:** Operations manager re-keys every shipped order
into QuickBooks Online to invoice the café. Average 11 minutes per
order. ~120 orders/week = 22 hours of re-keying per week. We watched
two transcription errors in one afternoon (one had a $340 swing).

**Why it persists:** QuickBooks is the system of record for finance and
the bookkeeper insists on it. No integration exists.

**Cost of inaction:** ~$1,100/week of clerical time + transcription
errors that surface as customer disputes.

**M1 target:** `InvoiceIssued` posts to QuickBooks Online via API. No
human re-keying. Errors go to a reconciliation queue.

---

## G-4 — SLA tracking (P1)

**What we observed:** Cafés expect orders confirmed by Tuesday to ship
by Friday. No system tracks this; ops manager hears about misses from
café complaints. Three SLA misses observed in audit period; cafés found
out before Northwind did in all three cases.

**Why it persists:** No one owns the metric.

**M1 target:** `OrderConfirmed` records a target ship-by date. Daily
report flags at-risk orders to ops manager.

---

## G-5 — Paper packing slips (P1)

**What we observed:** Packing slips are filled in by hand at pick time.
We saw three illegible slips and one dispute caused by a smudged weight.
Shipping labels are typed into ShipStation web UI from the slip.

**Why it persists:** It's how it has always been done. The pick area
has no printer.

**M1 target:** Picker app prints slip + label via ShipStation API at
`OrderPicked`.

---

## G-6 — Credit checks by memory (P1)

**What we observed:** Operations manager mentally vets every order
against "do they owe us money." No formal check. We surfaced one café
with $4,800 of overdue invoices that placed (and was confirmed for)
two new orders in the audit period.

**M1 target:** Hard credit check at `OrderSubmitted` against unpaid
invoices > 15 days. Soft warning at 7 days.

---

## G-7 — Standing orders (P1, deferred to M3)

**What we observed:** ~30 cafés have a "standing weekly order" — the
ops manager copies last week's order to a new email each Monday.
Average 4 minutes per café × 30 = 2 hours weekly of pure copy-paste.

**Why deferred:** Adds an order template aggregate not present in M1.
M2/M3 effort.

---

## G-8 — Cupping/QC trace (P2)

**What we observed:** Roastmaster keeps cupping notes in a leather
journal. Cannot cross-reference a delivered bean to its cupping score
without manually finding the date.

**Why parked:** Useful for marketing and quality consistency, but not
blocking the MVP. Revisit after M1 ships.
