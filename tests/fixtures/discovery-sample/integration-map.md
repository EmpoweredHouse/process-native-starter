# Integration Map — Northwind Coffee Roasters

**As-is and to-be IT infrastructure, scoped to M1.**
**Audit window:** 2026-02-14 to 2026-03-10

---

## External systems in use today

| System | Purpose | Auth | Cost/yr | Notes |
|---|---|---|---|---|
| QuickBooks Online (Plus) | Invoicing, A/R, GL | OAuth2 | $1,080 | System of record for finance. Bookkeeper will not move off it. |
| Stripe | Payment processing | API key | per-tx | Handles ACH and card. ~70% of payments today. |
| ShipStation | Carrier label generation | API key | $300 | Labels for FedEx Ground, UPS Ground, USPS. |
| Square POS | Café-side POS at five flagship cafés | OAuth2 | per-tx | Read-only sync nice-to-have, not blocking. |
| Google Workspace | Email, calendar, Sheets | OAuth2 | included | Sheets are the de facto MRP system today. |
| Postmark | Transactional email (existing portal) | API key | $120 | Will reuse for order confirmations. |

---

## To-be integration boundary

```
                    ┌──────────────────────────────────┐
                    │    Northwind Process Native      │
                    │    (Phoenix umbrella)            │
                    │                                  │
                    │  ┌─────────────┐  ┌────────────┐ │
   Café portal ────▶│  │ Order Intake │  │ Roast Sched │ │
   (LiveReact)      │  └──────┬──────┘  └─────┬──────┘ │
                    │         │                │        │
                    │  ┌──────▼──────────────▼──────┐  │
                    │  │ Fulfillment   │   Billing   │  │
                    │  └──────┬─────────────┬───────┘  │
                    └─────────┼─────────────┼──────────┘
                              │             │
                              ▼             ▼
                       ┌────────────┐ ┌─────────────┐
                       │ ShipStation│ │ QuickBooks  │
                       │   (REST)   │ │   Online    │
                       └────────────┘ └──────┬──────┘
                                             │ webhooks
                                             ▼
                                       ┌────────────┐
                                       │   Stripe   │
                                       └────────────┘
```

---

## Integration contracts

### QuickBooks Online (REST + OAuth2)

- **Direction:** outbound on `InvoiceIssued`, inbound webhook on payment.
- **Endpoint:** `POST /v3/company/{realmId}/invoice`.
- **Idempotency:** use our `Invoice.id` as `DocNumber`; QBO rejects
  duplicates so we get idempotency for free.
- **Failure mode:** if QBO is down, queue the invoice locally and retry
  with exponential backoff up to 24h. Surface to ops manager dashboard.
- **Auth refresh:** OAuth2 refresh token rotates every 100 days; needs a
  recurring job and a runbook.

### Stripe (webhooks)

- **Direction:** inbound on `payment_intent.succeeded`,
  `payment_intent.payment_failed`, `charge.dispute.created`.
- **Verification:** signature header, fail-closed on bad signature.
- **Mapping:** `metadata.invoice_id` carries our `Invoice.id`.
- **Failure mode:** Stripe retries on non-2xx. We must be idempotent on
  delivery (dedupe by `event.id`).

### ShipStation (REST)

- **Direction:** outbound on `OrderPicked` (creates shipment + label).
- **Endpoint:** `POST /shipments/createlabel`.
- **Asset:** label PDF returned inline; persist to object storage.
- **Failure mode:** offline-tolerant. Picker can pick without label;
  label generation queued. Operations dashboard surfaces queue depth.

### Square POS (read-only, deferred)

- **Direction:** inbound nightly sync of café sales.
- **Use case:** identify which beans sell through fastest at flagship
  cafés; informs roast plan recommendations.
- **Out of scope for M1.** Listed for completeness.

### Postmark (transactional email)

- **Direction:** outbound.
- **Templates:** order confirmation, ship notification, invoice issued.
- **Auth:** server token per environment.

---

## Internal boundaries

Modules within the umbrella correspond to bounded contexts. Each context
owns its schema; cross-context reads go through published events
(`Phoenix.PubSub`) and stable interfaces (`Northwind.OrderIntake.API`,
etc.). No shared tables across contexts.

---

## Data residency and compliance

- All systems are US-based; Northwind has no EU customers.
- PCI scope is reduced — Stripe handles card data; we never store PANs.
- Café tax IDs (EIN, sometimes SSN for sole proprietors) are PII and
  must be encrypted at rest. Use `Cloak.Ecto` or equivalent.
