# Domain Model — Northwind Coffee Roasters

**Source:** Event-storming workshop, 2026-03-12 (Northwind ops team + Appunite consultants)
**Method:** Big Picture → Process-level → Software design (DDD)
**Status:** Validated with operations and roastmaster; pending sign-off from finance

---

## Bounded Contexts

Five contexts emerged from event storming. Two are core (Order Intake, Roast
Scheduling), two are supporting (Fulfillment, Billing), one is generic
(Café Directory).

| Context | Type | Description |
|---|---|---|
| Order Intake | Core | Receives, validates, and confirms wholesale orders from cafés. Owns the order lifecycle from draft to confirmed. |
| Roast Scheduling | Core | Aggregates confirmed orders into daily roast batches sized to the roaster's capacity (50 lb drum, ~6 batches/day). Owns roast plan and bean-blend recipes. |
| Fulfillment | Supporting | Tracks roasted-bean inventory, picks/packs against confirmed orders, generates shipping labels and packing slips. |
| Billing | Supporting | Issues invoices on shipment, tracks payments, reconciles against QuickBooks. |
| Café Directory | Generic | Authoritative list of café accounts, contacts, delivery addresses, payment terms. |

## Context Relationships

```
       ┌─────────────────┐
       │ Café Directory  │ (upstream, conformist)
       └────────┬────────┘
                │ café accounts, terms
                ▼
       ┌─────────────────┐  Order        ┌────────────────────┐
       │  Order Intake   │──Confirmed───▶│  Roast Scheduling  │
       └────────┬────────┘               └──────────┬─────────┘
                │                                   │
                │ ConfirmedOrder                    │ RoastBatch
                ▼                                   ▼
       ┌─────────────────┐  Shipment     ┌────────────────────┐
       │   Fulfillment   │──Dispatched──▶│      Billing       │
       └─────────────────┘               └────────────────────┘
```

Order Intake is the **upstream** publisher; Roast Scheduling and
Fulfillment are downstream consumers via published domain events.

---

## Domain Events

Captured during event storming, sequenced chronologically per order:

| # | Event | Owner Context | Triggers |
|---|---|---|---|
| 1 | `CafeRegistered` | Café Directory | New café signs a wholesale agreement. |
| 2 | `OrderDrafted` | Order Intake | Café fills order portal cart but hasn't submitted. |
| 3 | `OrderSubmitted` | Order Intake | Café clicks "Submit". Triggers credit and SLA checks. |
| 4 | `OrderConfirmed` | Order Intake | Order passes validation; published to other contexts. |
| 5 | `OrderRejected` | Order Intake | Credit hold, blacklisted product, or SLA cannot be met. |
| 6 | `RoastBatchScheduled` | Roast Scheduling | Daily roast plan assigns this order's beans to a batch. |
| 7 | `RoastBatchCompleted` | Roast Scheduling | Roastmaster marks the batch finished. Beans available to pick. |
| 8 | `OrderPicked` | Fulfillment | Picker pulls beans from inventory against the order. |
| 9 | `ShipmentDispatched` | Fulfillment | Carrier label generated, package handed off. |
| 10 | `InvoiceIssued` | Billing | Invoice created on dispatch (terms net-15 default). |
| 11 | `PaymentReceived` | Billing | Stripe webhook or manual recon from QuickBooks. |
| 12 | `OrderClosed` | Order Intake | Payment received and shipment delivered. |

## Aggregates

### Order (Order Intake)

Root: `Order`. Invariants:
- Each `OrderLine` references exactly one bean SKU and a positive weight in pounds.
- Total weight per order ≤ 200 lb (single-pallet constraint).
- Cannot transition Submitted → Confirmed without a credit check pass.

### RoastBatch (Roast Scheduling)

Root: `RoastBatch`. Invariants:
- Single bean origin per batch (no cross-contamination).
- Total weight 30–50 lb (drum capacity).
- Scheduled date ≥ earliest required ship date − 1 business day.

### Shipment (Fulfillment)

Root: `Shipment`. Invariants:
- One shipment per order (no split shipments in M1).
- All lines must be picked before dispatch.
- Tracking number from carrier API required at dispatch.

### Invoice (Billing)

Root: `Invoice`. Invariants:
- One invoice per shipment.
- Amount = sum of `OrderLine.unitPrice × weight` plus shipping.
- State machine: Draft → Issued → Paid | Overdue.

### Cafe (Café Directory)

Root: `Cafe`. Invariants:
- Unique business tax ID.
- At least one delivery address.
- Payment terms one of: prepay, net-7, net-15, net-30.

---

## Ubiquitous Language

Operations vocabulary captured verbatim from interviews. Use these
terms in code and UI:

| Term | Definition |
|---|---|
| Café | Wholesale customer. Always lowercase "café" with the diacritic in user-facing copy. |
| Drop | A scheduled delivery to a café. A café may have multiple drops per week. |
| Drum | The roaster (50 lb capacity). Used metonymously for batch size. |
| Green | Unroasted bean inventory. |
| Cupping | Quality-tasting session. Out of scope for M1 but appears in roast notes. |
| Roastmaster | Person who runs the roaster and signs off on batches. |
| Pull | Removing a roasted batch from the drum at the right roast level. |
| SLA | Promised delivery window in business days from `OrderConfirmed`. Default 3. |
| Pallet | Shipping unit. One order = one pallet for M1. |
| Standing order | Recurring weekly order placed by template. Not in M1; deferred to M3. |
| Credit hold | Café has overdue invoices and cannot place new orders. |

---

## Process Flows

### Happy path: order placed Tuesday, delivered Friday

1. **Tue 09:00** — Café portal: barista logs in, fills cart from saved
   "weekly usual", submits order. `OrderSubmitted`.
2. **Tue 09:00** — Order Intake runs credit check (Billing) and SLA check
   (Roast Scheduling has capacity). Passes. `OrderConfirmed`.
3. **Tue 17:00** — Roastmaster opens daily plan view. Tomorrow's roasts
   include this order's beans. `RoastBatchScheduled`.
4. **Wed 06:00–14:00** — Roasting day. `RoastBatchCompleted` per batch.
5. **Wed 15:00** — Picker walks the floor with mobile app, picks against
   today's orders. `OrderPicked`.
6. **Wed 16:00** — Print packing slip, generate ShipStation label.
   `ShipmentDispatched`. `InvoiceIssued`.
7. **Fri 10:00** — Carrier delivers. Café signs.
8. **Fri 14:00** — Café pays via Stripe. `PaymentReceived`. `OrderClosed`.

### Sad paths surfaced during event storming

- **Bean shortage:** roast plan can't be filled because green inventory of
  origin X is depleted. Today this is caught only when the roastmaster
  loads green; we want to surface at `OrderConfirmed`.
- **Credit hold mid-flight:** café passes credit at `OrderSubmitted` but
  goes overdue before dispatch. Today no recheck happens; we want a check
  at `ShipmentDispatched`.
- **Carrier outage:** ShipStation API down; today picker waits or prints
  manually. We want a degraded mode that queues label generation.

---

## Out of Scope for M1

- Standing/recurring orders (deferred to M3).
- Split shipments across multiple pallets.
- Sample shipments to prospective cafés (handled by sales team in CRM).
- Cupping notes and quality scoring.
- Multi-currency (USD only).
