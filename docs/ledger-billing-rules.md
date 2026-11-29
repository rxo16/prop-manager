# Allottee ledger and billing rules

The Ledger page provides monthly bills and a separate allottee lookup. The lookup uses name for search and the allottee record ID for invoices and receipts. A receipt shows its actual payment date and its existing billing-month label. A monthly row may already include arrears carried forward, so adding recorded balances across months would overstate what is owed. The allottee dashboard sums gross monthly charges and receipt amounts independently across all recorded dates. The combined list uses billing month for invoices and actual receipt date for payments. The recorded outstanding card shows the latest bill balance when there is one bill for that month. It leaves multiple latest balances separate to avoid adding overlapping arrears. An overdue amount requires due dates and reliable invoice-level settlement. A bill breakdown shows the recorded monthly balance separately. There is no open-invoice filter until invoice-level settlement is available.

## Approved billing behavior

- Use the move-in day as the recurring cycle boundary. An 18 August start creates an August invoice covering 18 August through 17 September. A 26 August start creates a September invoice covering 26 August through 25 September, then an October invoice covering 26 September through 25 October.
- Apply the new rules to existing and new allottees from the January 2026 billing month. Preserve issued invoices. Verify historical service coverage before generating the first new invoice for each existing allottee. Where needed, create a one-time transition period so service days are neither omitted nor charged twice.
- Prorate rent through the last day of occupancy, inclusive. Keep other monthly charges at their full amount. Set a fixed monthly sanitation rate per unit and show it as a distinct invoice line. Preserve the amount billed if the configured unit rate later changes.
- Record small waivers as separate invoice-linked credits. Retain the original invoice, payment and waiver amounts. A waiver must not exceed the unpaid invoice balance.
- Suggest payment allocations in oldest-invoice order. Allow staff to override before posting. Record the receipt independently from its invoice allocations. Retain excess payment as unapplied credit.

## Database work required before posting under the new rules

The repository has no schema or definitions for the existing billing RPCs, triggers, generated fields or RLS. The preview does not activate new invoice calculations or alter existing records. Before implementing the posting path, obtain a schema-only export or the corresponding migrations and billing function definitions. No production credentials or customer records are needed.

The database contract needs authoritative service dates on invoices, per-unit sanitation configuration and a snapshot on each bill, invoice-linked waivers, and receipt allocations that can represent unapplied credit. Validate allottee and property authorization in the database. Posting receipts and updating allocations must be atomic and retry-safe. Determine the short-month boundary, proration rounding, and how transition invoices interact with historical carry-forward before processing real accounts.
