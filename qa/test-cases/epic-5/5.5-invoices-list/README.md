# Test cases: Story 5.5 Invoices list in Estimates & Invoices

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 5.5 Invoices list in Estimates & Invoices (`epics.md`, Epic 5). Tasks: 5.5-T1 #483 (the Invoices list endpoint), 5.5-T2 #484 (the Invoices tab).
- AC numbers follow the order of the criteria in `epics.md`: AC1 all Invoices of every status, each as a card; AC2 groups by created date, newest first, with "Today", "Yesterday", then the weekday and date; AC3 the Invoice card; AC4 a tap on a card opens the Invoice screen with "‹ Invoices"; AC5 the search field and the count line with no total; AC6 search as on the Estimates tab; AC7 no Invoices; AC8 **Add invoice** pinned at the bottom. Copying an Invoice is out of the MVP and not tested.
- **Test data, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Invoices of Provider A** (made in the runs of 5.1–5.4):
  - `Replace garbage disposal`: **Paid** (Paid in cash);
  - `Fix leaking faucet`: **Pending**, with a link;
  - `Seal leaky window`: **Pending**, with a link;
  - a **Canceled** one: if there is none, open a Job with a Pending Invoice that no other case needs (for example `Hang mirror`) and tap **…** › **Cancel job**;
  - **Rejected** only when Story 5.10 is on staging (the Customer rejects from the link); else this status is not checked here.
- **On the day of the run add** a Job for `QA Lakeside Rentals` (no phone, no address), with no Address, the title `Replace both bathroom faucets and the shower head in unit 4, then check the water pressure` (long, to check wrapping) and one Visit; tap **Add invoice**, add the standard items, **Save** (Total $187.36, Pending, no link).
- **N in the count line** is the number of Invoices in the account; count them before TC-5.5-02.
- **Groups.** Cards are grouped by the day the Invoice was made, in the Provider's time zone. The Invoices of 5.1–5.4 were made on 12/16/2026, so on a run on 12/17/2026 they are under "Yesterday", and the `QA Lakeside Rentals` Invoice under "Today"; on a later day they show as "Wed, Dec 16".
- **Provider C** has no Jobs and no Invoices (TC-5.5-01).
- **Checked in other stories:** **Add invoice** itself in [5.6](../5.6-add-from-invoices-list/README.md); the Invoice screen in [5.3](../5.3-invoice-screen-and-link/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.5-01](TC-5.5-01.md) | With no Invoices, the Invoices tab shows "No invoices yet." and Add invoice; another Provider's Invoices are not there | AC1, AC7, AC8 | High |
| [TC-5.5-02](TC-5.5-02.md) | The tab lists the Invoices of every status, each as a card, grouped by created date, newest first | AC1, AC2, AC5, AC8 | High |
| [TC-5.5-03](TC-5.5-03.md) | An Invoice card shows the Job title, total, Customer, address, number and date, status and › | AC3 | High |
| [TC-5.5-04](TC-5.5-04.md) | A tap on a card opens the Invoice screen with "‹ Invoices" and the same actions as from the Job | AC4 | High |
| [TC-5.5-05](TC-5.5-05.md) | Search finds Invoices by Customer name or Job title, in any order and case, and shows how many were found | AC5, AC6 | High |
| [TC-5.5-06](TC-5.5-06.md) | A search with no results shows "0 invoices found" and "No invoices found for 'gazebo'."; the number isn't searched | AC6 | Medium |

## Test run notes

- **Run on 2026-12-17** by QA-1 on staging, iPhone 12 Pro (iOS 27.2.1, Safari): all six cases Passed. Provider A had 7 Invoices: I-0008 (`QA Lakeside Rentals`, made for this run, Pending, $187.36) under "Today"; I-0006 Pending, I-0005 Canceled, I-0004 Pending, I-0003 Paid under "Yesterday"; I-0002 under "Mon, Dec 14"; I-0001 under "Thu, Dec 10". TC-5.5-03 was checked on the same screens as TC-5.5-02. The Job title of I-0008 was typed with "faucet" (not "faucets"); the searches gave the expected results. TC-5.5-01 was run on a new account with no Jobs (its "Confirm your email to send documents." banner is expected for an account whose email isn't confirmed). No bugs. Android not run yet.
- **Seen, not part of 5.5:** the Notifications bell on Estimates & Invoices; the bell belongs only on the tab screens (answer given to the developers on 2026-12-16).
