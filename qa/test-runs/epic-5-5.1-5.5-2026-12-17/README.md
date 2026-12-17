# Test run: Epic 5 Invoices, Stories 5.1–5.5 · 2026-12-16 – 2026-12-17

## Environment

| Field | Value |
|---|---|
| **Dates** | 2026-12-16 (5.1–5.4) and 2026-12-17 (5.5) |
| **Host** | Staging, build not recorded |
| **Phone** | iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine. The Customer's page in a private tab on the same iPhone; "meanwhile" cases (TC-5.2-04…06) in two Safari tabs |
| **Android** | Samsung Galaxy A31: not run yet |
| **Account** | Provider A of the [Epic 4 test data](../../test-cases/epic-4/README.md#test-data); TC-5.5-01 on a new account with no Jobs |
| **Test data** | [Epic 5 test data](../../test-cases/epic-5/README.md#test-data) and the Jobs listed in each story README |
| **Run by** | QA-1 |

**Screenshots.** Only for the bugs, in the bug folders.

## Results

On the iPhone: Passed **29** · Failed **0** · Not run **1** · Total **30**. Android not run, so by the template no case counts as Passed on both phones yet.

| ID | Title | Status (iPhone) | Bug ID | Date (2026-) | Note |
|---|---|---|---|---|---|
| [TC-5.1-01](../../test-cases/epic-5/5.1-invoice-created-on-approval/TC-5.1-01.md) | Approving the Estimate creates a Pending Invoice with the next number | Passed | — | 12-16 | The new Invoice got I-0003 (`Replace garbage disposal`); covers TC-4.8-04 (QA-2, Blocked) |
| [TC-5.1-02](../../test-cases/epic-5/5.1-invoice-created-on-approval/TC-5.1-02.md) | The Invoice has the Estimate's items and tax and the Job's Customer; no Photos | Passed | — | 12-16 |  |
| [TC-5.1-03](../../test-cases/epic-5/5.1-invoice-created-on-approval/TC-5.1-03.md) | Once the Invoice exists, the Estimate can't be edited | Passed | — | 12-16 |  |
| [TC-5.1-04](../../test-cases/epic-5/5.1-invoice-created-on-approval/TC-5.1-04.md) | The Customer's data can't be edited on the Invoice; changes in My Items don't change it | Passed | — | 12-16 |  |
| [TC-5.1-05](../../test-cases/epic-5/5.1-invoice-created-on-approval/TC-5.1-05.md) | "Set up tax rate" on the Invoice when the tax rate isn't set | Passed | — | 12-16 |  |
| [TC-5.1-06](../../test-cases/epic-5/5.1-invoice-created-on-approval/TC-5.1-06.md) | Saving the Invoice with no signal keeps what was entered | Passed | — | 12-16 | Total $199.85 (the pipe is Not taxable) |
| [TC-5.2-01](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-01.md) | Add invoice opens a blank "New invoice" form with the Job's Customer and description | Passed | — | 12-16 |  |
| [TC-5.2-02](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-02.md) | Save makes a Pending Invoice with the next number; the Job gets no Add estimate | Passed | — | 12-16 | `Fix leaking faucet` got I-0004 |
| [TC-5.2-03](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-03.md) | No Add invoice on a Job whose Estimate is Pending or Rejected, or on a Canceled Job | Passed | — | 12-16 |  |
| [TC-5.2-04](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-04.md) | The Job gets an Estimate while the Invoice form is open: Save is refused with a toast | Passed | — | 12-16 | Two Safari tabs |
| [TC-5.2-05](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-05.md) | The Job gets an Invoice while the Invoice form is open: Save is refused with a toast | Passed | — | 12-16 | Two Safari tabs; `Hang mirror` got I-0005 |
| [TC-5.2-06](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-06.md) | The Job is deleted while the Invoice form is open: "This job no longer exists." | Passed | — | 12-16 | Two Safari tabs; found BUG-028 on the way (not against 5.2) |
| [TC-5.2-07](../../test-cases/epic-5/5.2-add-invoice-in-a-job/TC-5.2-07.md) | An Invoice can't be started from a Customer card | Passed | — | 12-16 |  |
| [TC-5.3-01](../../test-cases/epic-5/5.3-invoice-screen-and-link/TC-5.3-01.md) | The Pending Invoice screen from the Job shows everything top to bottom | Passed | — | 12-16 |  |
| [TC-5.3-02](../../test-cases/epic-5/5.3-invoice-screen-and-link/TC-5.3-02.md) | From the Invoices list the back is "‹ Invoices" | Passed | — | 12-16 |  |
| [TC-5.3-03](../../test-cases/epic-5/5.3-invoice-screen-and-link/TC-5.3-03.md) | Generate link shows "The link works until …" and Copy link; Paid in cash stays | Passed | — | 12-16 | I-0004, "works until 12/23/2026" |
| [TC-5.3-04](../../test-cases/epic-5/5.3-invoice-screen-and-link/TC-5.3-04.md) | The link opens without sign-in and shows the Customer's page only | Passed | — | 12-16 |  |
| [TC-5.3-05](../../test-cases/epic-5/5.3-invoice-screen-and-link/TC-5.3-05.md) | After 7 days the link stops; Generate link makes the same link work again | Not run | — | — | Needs 7 days: run on 2026-12-24 or later with I-0006 (`Seal leaky window`, link kept in Notes on the iPhone) |
| [TC-5.4-01](../../test-cases/epic-5/5.4-paid-locked-cancel-and-back-to-active/TC-5.4-01.md) | Cancel job makes its Pending Invoice Canceled; the link says so | Passed | — | 12-16 |  |
| [TC-5.4-02](../../test-cases/epic-5/5.4-paid-locked-cancel-and-back-to-active/TC-5.4-02.md) | Move to Active makes the Invoice Pending; its link works again only after Generate link, the same link and number | Passed | — | 12-16 |  |
| [TC-5.4-03](../../test-cases/epic-5/5.4-paid-locked-cancel-and-back-to-active/TC-5.4-03.md) | Back to Active, the approved Estimate is Pending again and can't be changed while the Job has an Invoice | Passed | — | 12-16 |  |
| [TC-5.4-04](../../test-cases/epic-5/5.4-paid-locked-cancel-and-back-to-active/TC-5.4-04.md) | When the Customer approves the Estimate again, no new Invoice is made; the Invoice can be paid | Passed | — | 12-16 | I-0003 Paid in cash; the Job Completed |
| [TC-5.4-05](../../test-cases/epic-5/5.4-paid-locked-cancel-and-back-to-active/TC-5.4-05.md) | A Paid Invoice has no buttons; the Job is Completed and can't be canceled | Passed | — | 12-16 |  |
| [TC-5.4-06](../../test-cases/epic-5/5.4-paid-locked-cancel-and-back-to-active/TC-5.4-06.md) | After Move to Active a rejected Estimate leaves the Invoice Pending; Revise comes back only after the Invoice is deleted | Passed | — | 12-16 | `Fix ceiling fan`: Estimate Rejected ("Too late"), I-0007 deleted |
| [TC-5.5-01](../../test-cases/epic-5/5.5-invoices-list/TC-5.5-01.md) | With no Invoices, the Invoices tab shows "No invoices yet." and Add invoice; another Provider's Invoices are not there | Passed | — | 12-17 | A new empty account (Provider C not used) |
| [TC-5.5-02](../../test-cases/epic-5/5.5-invoices-list/TC-5.5-02.md) | The tab lists the Invoices of every status, each as a card, grouped by created date, newest first | Passed | — | 12-17 | 7 Invoices; groups "Today", "Yesterday", "Mon, Dec 14", "Thu, Dec 10" |
| [TC-5.5-03](../../test-cases/epic-5/5.5-invoices-list/TC-5.5-03.md) | An Invoice card shows the Job title, total, Customer, address, number and date, status and › | Passed | — | 12-17 | Checked on the screens of TC-5.5-02 |
| [TC-5.5-04](../../test-cases/epic-5/5.5-invoices-list/TC-5.5-04.md) | A tap on a card opens the Invoice screen with "‹ Invoices" and the same actions as from the Job | Passed | — | 12-17 | `faucet` finds 2 cards: I-0008's title has "faucet" too |
| [TC-5.5-05](../../test-cases/epic-5/5.5-invoices-list/TC-5.5-05.md) | Search finds Invoices by Customer name or Job title, in any order and case, and shows how many were found | Passed | — | 12-17 |  |
| [TC-5.5-06](../../test-cases/epic-5/5.5-invoices-list/TC-5.5-06.md) | A search with no results shows "0 invoices found" and "No invoices found for 'gazebo'."; the number isn't searched | Passed | — | 12-17 |  |

## Bugs found

No bugs against the acceptance criteria of 5.1–5.5. Found on the way:

| Bug | GitHub | Story | Severity · Priority | Case |
|---|---|---|---|---|
| [BUG-028](../../bugs/epic-3/3.4-job-screen/BUG-028.md): "This job no longer exists." also shows a second back, "Back to jobs" | #644 | 3.4 (also 4.5, 5.2, 6.6) | Minor · Low | TC-5.2-06 |

## Notes on the run

- **TC-4.8-04** (QA-2, Blocked: the Invoice made on approval) is covered by TC-5.1-01 and TC-5.1-02, which passed.
- **Docs fixed during the run (BA, 2026-12-16):** Stories 4.6, 4.7, 5.3, 5.9 and EXPERIENCE P-11 now give the order of the app: the number, then "Created", then the Job title in bold (commit 4998e8a2); Story 6.6 now says "This job no longer exists." (commit f07dddf2).
- **To change later (BA), not bugs:**
  - the look of the grey line with the lock "To change this estimate, delete the invoice first." (TC-5.4-03, TC-5.4-06); how is not decided yet;
  - an icon on the toasts "This job already has an estimate." and "This job already has an invoice." (TC-5.2-04, TC-5.2-05); which icon is not decided yet, Stories 4.5 and 5.2 say no icon.
- **Seen, not part of 5.1–5.5:** the Notifications bell on Estimates & Invoices; the bell belongs only on the tab screens (answer given to the developers on 2026-12-16).
- **Not run:** TC-5.3-05 (the link after 7 days), on 2026-12-24 or later.

## Test data at the end

| Job | Customer | Documents at the end |
|---|---|---|
| `Replace garbage disposal` | QA Customer A | E-0010 Approved; I-0003 Paid in cash; the Job Completed |
| `Fix leaking faucet` | QA Customer A | I-0004 Pending, link works until 12/23/2026 |
| `Patch drywall` | QA Customer A | Estimate Pending |
| `Replace door lock` | QA Customer A | Estimate Rejected |
| `Paint fence gate` | QA Customer A | Canceled |
| `Install shelf` | QA Customer A | Estimate Pending |
| `Hang mirror` | QA Customer A | I-0005 Canceled |
| `Clean gutters` | QA Customer A | Deleted (TC-5.2-06) |
| `Seal leaky window` | QA Customer A | I-0006 Pending, link works until 12/23/2026 (for TC-5.3-05) |
| `Fix ceiling fan` | QA Customer A | Estimate Rejected ("Too late"); I-0007 deleted |
| `Replace both bathroom faucet and the shower head in unit 4, then check the water pressure` | QA Lakeside Rentals (new, no phone, no address) | I-0008 Pending, $187.36, no link |

Invoices in the account at the end: 7 (I-0001…I-0006, I-0008). Settings: `Sales tax` 8.25%.
