# Test cases: Epic 6 — Expenses, Job Profit and notifications

| Story | Folder |
|---|---|
| 6.1 Add an expense to a Job | [6.1-add-expense](6.1-add-expense/) |
| 6.2 Edit and delete an expense | [6.2-edit-and-delete-expense](6.2-edit-and-delete-expense/) |
| 6.3 Expenses on the Job screen | [6.3-expenses-on-job-screen](6.3-expenses-on-job-screen/) |
| 6.4 Job Profit | [6.4-job-profit](6.4-job-profit/) |
| 6.5 Profit of a canceled Job and after Move to Active | [6.5-canceled-job-profit](6.5-canceled-job-profit/) |
| 6.6 Emails to the Provider | [6.6-emails-to-provider](6.6-emails-to-provider/) |
| 6.7 Notifications in the app | [6.7-notifications](6.7-notifications/) |

Story 6.8 (the Profit overview for this week and this month) is out of the MVP and has no test cases.

The cases are written from the Epic 6 stories in `_bmad-output/planning-artifacts/epics.md` and checked against EXPERIENCE.md, DESIGN.md, the PRD and the design notes in `docs/design/epic6/`. Stories 6.1–6.7 are on `main` (PR #662, 17 Dec 2026).

**Updated 18 Dec 2026** after comparing the app with the docs: five new cases, not run yet: TC-6.2-09 (Save in Edit with no signal), TC-6.4-08 (Profit after an online payment), TC-6.4-09 ("Profit $0.00"), TC-6.5-05 (a Canceled Job with no Invoice) and TC-6.7-10 (the bell only on the tab screens, Back to Customers and More). Steps were also fixed in TC-6.1-02, 6.1-06, 6.3-02, 6.4-07, 6.5-04, 6.6-01…04, 6.6-06, 6.7-02 and 6.7-03. Epic 6 now has 55 cases.

Add a folder for each story as its test cases are written, and link it here. See [how to add test cases](../README.md#how-to-add-test-cases).

## Decisions the cases follow

Made after the Epic 6 stories of 11 Dec 2026 and written into `epics.md` on 17 and 18 Dec 2026:

- **The empty parts of the Job screen** ("No expenses yet." and the two Profit lines) are grey text in a white card, as "No estimate yet." (Job screen_Empty sections_2026.12.18.pdf, BA decision, 18 Dec 2026; was: no card, 15 Dec 2026). BUG-033 was fixed and checked on staging on 21 Dec 2026: TC-6.3-01, TC-6.4-01, TC-6.4-06 and TC-6.5-01 passed.
- **"Only you see the profit."** is a caption under the Profit card, not a row in it (Job screen_Profit block_2026.12.18.pdf, BA decision, 18 Dec 2026). BUG-032 was fixed and checked on staging on 21 Dec 2026: TC-6.4-02 passed.
- **The comment on a notification card** is in straight quotes, as everywhere in the app (EXPERIENCE.md "Quotes"; BUG-035, 18 Dec 2026). Fixed and checked on staging on 18 Dec 2026. The rejection email got straight quotes too (BUG-031, fixed 18 Dec 2026).
- **The email** has no line after the sign-off, and the Customer's name is the one saved on the document (BA decisions, 15 Dec 2026).
- **The sheet title is "New expense"** (BUG-029, agreed with the client, 17 Dec 2026). Fixed on 18 Dec 2026 (PR #679) and checked on staging on 18 Dec 2026.

## Test data

The same accounts, Company profile, tax, My Items and Customers as [Epic 4 test data](../epic-4/README.md#test-data), and the standard Invoice of [Epic 5 test data](../epic-5/README.md#test-data). New for Epic 6:

- **The standard expenses:** `Copper fittings` $25.50 and `Fuel` $15.00, Total $40.50.
- **The Profit** is counted from the Invoice **before tax**: the standard Invoice gives "Invoice (before tax)" $174.98, so with the standard expenses "Profit $134.48". With `Compressor` $200.00 added: "Loss −$65.52".
- **Jobs:** each story README lists the ones it needs. Use a new Job for each, so one case doesn't change another's data.
- **The Customer side.** The Customer has no account: paste the link into a private tab (Safari Private Browsing, Chrome Incognito) on the same phone. "In the app" means the Provider's side.
- **Emails** go to the account email of Provider A (6.4, 6.6). For TC-6.6-07, QA Customer A's email must be a test mailbox QA can open.
- **E-NNNN** and **I-NNNN** are the numbers the documents got on Save. **MM/DD/YYYY** is a date in US format; "today" is the day of the run.

## Run order

- **Day 1:** 6.1, then 6.2 (TC-6.2-07 uses the Jobs of TC-6.1-08), then 6.3.
- **Day 2:** 6.4, then 6.5.
- **Day 3:** 6.6; then open the bell once and leave the screen, and run 6.7 in order (TC-6.7-04 continues TC-6.7-03).

Run each part in one sitting where possible: the staging database pauses after 15 minutes without activity.
