# Test cases: Epic 5 — Invoices

| Story | Folder |
|---|---|
| 5.1 Invoice created automatically when the Estimate is approved | [5.1-invoice-created-on-approval](5.1-invoice-created-on-approval/) |
| 5.2 Add an invoice in a Job without an Estimate | [5.2-add-invoice-in-a-job](5.2-add-invoice-in-a-job/) |
| 5.3 Invoice screen, Generate link and Copy link | [5.3-invoice-screen-and-link](5.3-invoice-screen-and-link/) |
| 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active | [5.4-paid-locked-cancel-and-back-to-active](5.4-paid-locked-cancel-and-back-to-active/) |
| 5.5 Invoices list in Estimates & Invoices | [5.5-invoices-list](5.5-invoices-list/) |
| 5.6 Add an invoice from the Invoices list | [5.6-add-from-invoices-list](5.6-add-from-invoices-list/) |
| 5.7 Edit a Pending Invoice, choose and add items | [5.7-edit-pending-invoice](5.7-edit-pending-invoice/) |
| 5.8 Delete a Pending Invoice and add it again | [5.8-delete-and-add-again](5.8-delete-and-add-again/) |
| 5.9 Customer opens the Invoice link and pays | [5.9-customer-opens-and-pays](5.9-customer-opens-and-pays/) |
| 5.10 Customer rejects the Invoice | [5.10-customer-rejects](5.10-customer-rejects/) |
| 5.11 Revise a Rejected Invoice | [5.11-revise-rejected](5.11-revise-rejected/) |

The cases are written from the Epic 5 stories in `_bmad-output/planning-artifacts/epics.md` and checked against the design notes in `docs/design/epic5/`. Stories 5.6–5.9 are on `main` (PR #593, 14 Dec 2026); 5.10 and 5.11 are on `feature/5.10-5.11-reject-and-revise-invoice`, not merged yet. Stories 5.1–5.5 are on `main` as well; 5.1 and 5.2 were run on 2026-12-16 (iPhone).

Add a folder for each story as its test cases are written, and link it here. See [how to add test cases](../README.md#how-to-add-test-cases).

## Test data

The same accounts, Company profile, tax, My Items and Customers as [Epic 4 test data](../epic-4/README.md#test-data). New for Invoices:

- **The standard Invoice:** `AC repair` × 1 and `Copper pipe 1/2"` × 2 → Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36. On the Customer's page the button reads **Pay $187.36**.
- **A shared Invoice:** in the Job tap **Add invoice** (Story 5.2), add the standard items, tap **Save**, then **Generate link** and **Copy link**.
- **Jobs:** each story README lists the ones it needs. Use a new Job for each, so one case doesn't change another's data.
- **The Customer side.** The Customer has no account: paste the link into a private tab (Safari Private Browsing, Chrome Incognito) on the same phone. "In the app" means the Provider's side.
- **I-NNNN** is the number the Invoice got on Save, **E-NNNN** the Estimate's. **MM/DD/YYYY** is a date in US format; "today" is the day of the run.
- **Emails** go to the account email of Provider A (TC-5.9-05, TC-5.10-06).

## Run order

- **7 days before:** make the shared Invoice of `Seal bathtub` (TC-5.9-07).
- **Day 1:** 5.6, 5.7, 5.8, then 5.9.
- **When 5.10 and 5.11 are on staging:** 5.10, then 5.11 (it uses the Rejected Invoice of TC-5.10-03).

Run each part in one sitting where possible: the staging database pauses after 15 minutes without activity.
