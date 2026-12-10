# Test cases: Epic 4 — Estimates

| Story | Folder |
|---|---|
| 4.1 Estimate form from a Job | [4.1-estimate-form-from-a-job](4.1-estimate-form-from-a-job/README.md) |
| 4.2 Line items on an Estimate | [4.2-line-items-on-an-estimate](4.2-line-items-on-an-estimate/README.md) |
| 4.3 Tax and totals on an Estimate | [4.3-tax-and-totals-on-an-estimate](4.3-tax-and-totals-on-an-estimate/README.md) |
| 4.4 Edit and delete a Pending Estimate | [4.4-edit-and-delete-a-pending-estimate](4.4-edit-and-delete-a-pending-estimate/README.md) |
| 4.5 One Estimate per Job | [4.5-one-estimate-per-job](4.5-one-estimate-per-job/README.md) |
| 4.6 Estimate screen and the link | [4.6-estimate-screen-and-the-link](4.6-estimate-screen-and-the-link/README.md) |
| 4.7 Customer opens the Estimate link | [4.7-customer-opens-the-estimate-link](4.7-customer-opens-the-estimate-link/README.md) |
| 4.8 Customer approves the Estimate | [4.8-customer-approves](4.8-customer-approves/) |
| 4.9 Customer rejects the Estimate | [4.9-customer-rejects](4.9-customer-rejects/) |
| 4.10 Email to the Provider when the Customer answers | [4.10-email-to-provider](4.10-email-to-provider/) |
| 4.11 Revise a Rejected Estimate | [4.11-revise-rejected](4.11-revise-rejected/) |
| 4.12 Estimate canceled with its Job | [4.12-canceled-with-job](4.12-canceled-with-job/) |
| 4.13 Estimates list in Estimates & Invoices | [4.13-estimates-list](4.13-estimates-list/) |
| 4.14 Add an Estimate from the Estimates list | [4.14-add-from-list](4.14-add-from-list/) |

The cases are written from the Epic 4 stories in `_bmad-output/planning-artifacts/epics.md` (approved on 1 Dec 2026), before Epic 4 is on staging. Check them against the design notes when the stories are built, and add the task numbers to each story README.

Add a folder for each story as its test cases are written, and link it here. See [how to add test cases](../README.md#how-to-add-test-cases).

## Test data

Used by every story folder above, unless its README says otherwise. Password for all accounts: `Plumber2026`.

- **Accounts.** The iPhone and the Android phone each use their own accounts with the same data, so the numbers and counts in the cases are the same on both phones:
  - **Provider A**: `qa+e1@[domain]` (iPhone), `qa+e3@[domain]` (Android). Most cases.
  - **Provider C**: `qa+e2@[domain]` (iPhone), `qa+e4@[domain]` (Android). Onboarding done, no Jobs and no Estimates (TC-4.13-01).
  - **Provider B**: `qa+5@[domain]`, for data isolation (test plan §4.3).
- **Company profile of Provider A:** business name `QA Handy Services`, phone `(512) 555-0100`, address `200 Main St, Austin, TX 78701`.
- **Tax & time zone:** `Sales tax`, 8.25%; the time zone of the phone.
- **My Items:** `AC repair`, Service, Taxable, $150.00; `Copper pipe 1/2"`, Material, Not taxable, $12.49.
- **Customers:** `QA Customer A`, phone `(512) 555-0147`, Address `14 Oak St, Austin, TX 78701`; `QA Customer B`, no phone, no Address; `QA Lakeside Rentals`, no phone, no Address (Story 4.13).
- **Jobs** are made for `QA Customer A` at `14 Oak St, Austin, TX 78701` unless the case says otherwise; each story README lists the ones it needs.
- **The standard Estimate:** `AC repair` × 1 and `Copper pipe 1/2"` × 2 → Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36.
- **A shared Estimate:** in the Job tap **Add estimate**, add the standard items, tap **Save**, then **Generate link** and **Copy link**.
- **The Customer side.** The Customer has no account: paste the link into a private tab (Safari Private Browsing, Chrome Incognito) on the same phone. "In the app" means the Provider's side.
- **E-NNNN** is the number the Estimate got on Save, **I-NNNN** the Invoice's. **MM/DD/YYYY** is a date in US format; "today" is the day of the run.

## Run order

Run the stories in order, 4.8 to 4.14: 4.13 and 4.14 use the Estimates and Jobs made in 4.8–4.12.

- **Day 1:** make the Estimate of `Paint front door` (4.11) and share it; run 4.8, 4.9, 4.10 and 4.12.
- **Day 2:** run 4.11 (its link was made the day before) and then 4.13 and 4.14 (the list needs Estimates from an earlier day).

Run each day in one sitting where possible: the staging database pauses after 15 minutes without activity.
