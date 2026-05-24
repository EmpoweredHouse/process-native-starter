# Product Backlog — Northwind Coffee Roasters

**Source:** Phase 2 prioritization workshop, 2026-03-15
**Format:** User stories with priority (P0/P1/P2), bounded context tag, and acceptance criteria
**Status:** Stack-ranked within priority bands. M1 candidates are P0 + selected P1.

Priority key:
- **P0** — must ship in M1. Without it the system is not usable in production.
- **P1** — should ship in M1 if effort permits, otherwise M2.
- **P2** — desired, parked for later milestones.

---

## P0 — Must Ship in M1

### S-01 [Order Intake] Café places order via portal

> As a barista, I want to place a wholesale order from a web portal so
> that I don't have to email the order in.

**Acceptance:**
- Portal is mobile-friendly (most baristas place orders on phones).
- Cart accepts multiple bean SKUs and weights in 1-lb increments.
- Submitting triggers `OrderSubmitted`; café receives a confirmation
  email within 60 seconds.
- Save-as-draft works (browser refresh does not lose cart contents).

### S-02 [Order Intake] System validates order on submission

> As an operations manager, I want orders auto-validated for credit and
> SLA so that I don't have to mentally vet every one.

**Acceptance:**
- Credit check passes if café has zero invoices > 15 days overdue.
- SLA check passes if today + 3 business days ≤ café's next available
  drop date.
- Either failure → `OrderRejected` with a human-readable reason.

### S-03 [Order Intake] Café sees order status

> As a café manager, I want to see whether my order is confirmed,
> roasting, shipped, or delivered so that I can plan staffing.

**Acceptance:**
- Status page accessible via emailed link (no login friction for ops).
- States: Submitted → Confirmed → Roasting → Picked → Shipped → Delivered.
- Updates within 30 seconds of underlying state change.

### S-04 [Roast Scheduling] Roastmaster sees daily roast plan

> As a roastmaster, I want a single view of tomorrow's roasts grouped
> by bean origin so that I can plan my day in 5 minutes instead of 45.

**Acceptance:**
- Plan auto-aggregates confirmed orders by origin and required ship date.
- Shows total weight per origin; flags batches that exceed drum capacity
  with a recommended split.
- Printable as a one-page PDF (roastmaster posts on the wall).

### S-05 [Roast Scheduling] Roastmaster marks batch complete

> As a roastmaster, I want to mark a batch complete from a tablet at the
> roaster so that beans become pickable without me walking to the office.

**Acceptance:**
- Mobile-friendly; tablet propped at roaster.
- Records actual yield (allows for shrinkage variance).
- Decrements green inventory by `batch_weight × 1.18`.

### S-06 [Fulfillment] Picker picks orders from mobile

> As a picker, I want a mobile pick list so that I'm not carrying paper.

**Acceptance:**
- Pick list shows orders due today, sorted by carrier pickup time.
- Picker scans bean tag (or taps SKU) and enters weight; system
  validates against the order line.
- Triggers `OrderPicked` on completion.

### S-07 [Fulfillment] System generates shipping label

> As a picker, I want labels printed automatically so that I'm not typing
> into ShipStation.

**Acceptance:**
- Label printed via ShipStation API at `OrderPicked`.
- If ShipStation is down, label request queues; picker proceeds.
- Label format matches current carrier preferences (FedEx, UPS, USPS).

### S-08 [Billing] System invoices on dispatch

> As a bookkeeper, I want invoices auto-posted to QuickBooks so that I
> stop re-keying.

**Acceptance:**
- `ShipmentDispatched` triggers `InvoiceIssued`.
- Invoice posts to QuickBooks Online with line items matching the order.
- Failed posts surface in a reconciliation queue, not silently dropped.

### S-09 [Billing] System reconciles Stripe payments

> As a bookkeeper, I want Stripe payments matched to invoices
> automatically so that I don't reconcile by hand.

**Acceptance:**
- Stripe webhook on `payment_intent.succeeded` triggers `PaymentReceived`.
- Invoice marked Paid; QuickBooks updated.
- Mismatched amounts go to reconciliation queue.

### S-10 [Café Directory] Ops manager manages café accounts

> As an operations manager, I want to add and edit café accounts so that
> sales can sign new cafés without engineering involvement.

**Acceptance:**
- CRUD on Cafe + Contact + DeliveryAddress.
- Inline validation of tax ID format.
- Changes effective immediately (no nightly sync).

---

## P1 — Should Ship in M1 if Effort Permits

### S-11 [Roast Scheduling] System surfaces green shortfall at confirm

> As an operations manager, I want a warning if a confirmed order would
> exhaust green inventory before the next planned green delivery.

**Acceptance:**
- At `OrderConfirmed`, system checks projected green for each origin
  against open orders.
- Soft warning to ops manager dashboard if shortfall is projected.

### S-12 [Order Intake] Saved-cart "weekly usual"

> As a barista, I want to save my common order as a template so that
> placing weekly orders takes 30 seconds.

**Acceptance:**
- One template per café (M1 limit).
- Loads into cart; barista can edit before submitting.

### S-13 [Order Intake] At-risk SLA dashboard

> As an operations manager, I want a dashboard of confirmed orders at
> risk of missing SLA so that I can intervene before the café complains.

**Acceptance:**
- Lists orders where today + business days remaining < target ship date.
- Updates in real-time as roast batches complete.

### S-14 [Billing] Manual reconciliation queue

> As a bookkeeper, I want a queue of invoices that failed to post or
> mismatch payments so that nothing falls through the cracks.

**Acceptance:**
- One queue, sortable by age and amount.
- Resolve actions: retry post, mark resolved, add note.

---

## P2 — Parked for M2/M3

### S-15 [Order Intake] Standing orders (recurring)

Recurring orders auto-created weekly from a template. Adds an
`OrderTemplate` aggregate. Material complexity; deferred to M3.

### S-16 [Roast Scheduling] Cupping notes per batch

Roastmaster captures cupping scores per batch; surfaces on café-facing
status page. Useful but non-blocking. M3.

### S-17 [Fulfillment] Split shipments

Allow one order to ship in multiple pallets if combined weight exceeds
200 lb. Edge case at current volumes; M2 if customer demand surfaces.

### S-18 [Billing] Multi-currency

Northwind has no non-USD customers today. Park indefinitely.
