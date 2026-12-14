# Test run: Epic 4 Estimates, Stories 4.8–4.14 · 2026-12-10

## Environment

| Field | Value |
|---|---|
| **Date** | 2026-12-10 (the date in the app; the account's time zone is Samoa, left as it was) |
| **Host** | Staging: `https://ca-service-provider-web.wittydesert-9c9708b2.swedencentral.azurecontainerapps.io/` |
| **Phones** | iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome. Every case run was also run on both phones |
| **First pass** | Chrome on Windows 11, DevTools device mode, viewport **394 × 852**, iPhone user agent; the screenshots come from it |
| **Account** | Provider A of the [Epic 4 test data](../../test-cases/epic-4/README.md#test-data) (the user's staging test account, signed in by the user) |
| **Customer side** | Customer links opened in the same tab as the Provider, then back (no sign-in on `/e/…` pages). Only for TC-4.11-04 the Customer page was open in a second tab at the same time; that tab was **267 px** wide, not 394 |
| **Run by** | QA-2 |

**How it was run.** Mouse clicks time out under DevTools emulation, so taps were done by JavaScript clicks on the buttons and links, and typing by the keyboard after focusing the field. No native browser dialogs were triggered; every dialog in the app is its own pop-up or sheet.

**Screenshots.** In [screenshots/](screenshots/), named `TC-<id>-step<N>.png` and `BUG-<nnn>-….png`. Each is a capture of the whole viewport. All **125** files are PNG, **333 × 723 px**: the 394 × 852 viewport scaled down, not a full-resolution phone capture.

## Results

Passed **29** · Failed **3** · Blocked **5** · Total **37**.

**Re-checked by hand on 2026-12-10.** TC-4.9-02 and TC-4.12-03 failed in the first run, but the findings weren't reproduced by hand: the comment field stops at 1,000 characters (the text was put in by JavaScript, which skips the limit), and Cancel job does make the Invoice Canceled. Both cases are Passed. BUG-018 and BUG-020 were confirmed by hand. A Job with an Invoice in Choose job isn't filed as a bug: the Jobs list gets the Invoice in Story 5.6, so TC-4.14-04, 07 and 08 are Blocked until then.

| ID | Title | Status | Bug ID | Screenshots | Note |
|---|---|---|---|---|---|
| TC-4.8-01 | Approve asks "Approve this estimate?" with the number, business name and total; Not yet changes nothing | Passed | — | TC-4.8-01-step1…4 | `Fix AC unit`, E-0003 |
| TC-4.8-02 | Yes, approve makes the Estimate Approved; the page shows "✓ You approved this estimate on…" and no buttons | Passed | — | TC-4.8-02-step1…2 | |
| TC-4.8-03 | The Provider sees the Approved label and "Approved on MM/DD/YYYY" with no buttons, from the Job and from the Estimates list | Passed | — | TC-4.8-03-step1…4 | |
| TC-4.8-04 | Approving creates a Pending Invoice on the Job with the same items and tax | Blocked | — | TC-4.8-04-step1…2 | Steps 1 and 3 passed: Invoice I-0001, Pending, is on the Job. Step 2 (same items and tax) can't be checked: the Invoice screen (Epic 5) shows only the header "Invoice" |
| TC-4.9-01 | Reject opens "What would you like changed?" with Send inactive; ✕ closes it and nothing changes | Passed | — | TC-4.9-01-step1…4 | `Replace water heater`, E-0004 |
| TC-4.9-02 | The comment takes up to 1,000 characters; Send turns inactive again when the field is emptied | Passed | — | TC-4.9-02-step1…4 | First run: 1,001 characters stayed in the field (put in by JavaScript). Re-checked by hand: the field stops at 1,000 |
| TC-4.9-03 | Send makes the Estimate Rejected; the page shows "You rejected this estimate on…" and no buttons | Passed | — | TC-4.9-03-step1…2 | Comment `Can you do $150?` |
| TC-4.9-04 | The Provider sees the Rejected label, the Customer's comment on top and only Revise | Passed | — | TC-4.9-04-step1…4 | Shown as "QA asked: “Can you do $150?”", see deviations |
| TC-4.10-01 | Approval sends the Provider "QA Customer A approved estimate E-NNNN" with the Job, total and date, and no button | Passed | — | none | Checked by QA-2 in the inbox on the phones: subject, text and no button as expected. No screenshot |
| TC-4.10-02 | Rejection sends the Provider "QA Customer A rejected estimate E-NNNN" with the Job, total, date and the comment | Passed | — | none | As TC-4.10-01, with the comment in the text |
| TC-4.11-01 | Revise opens the form with the Customer's comment pinned on top, the saved items and no Delete | Passed | — | TC-4.11-01-step1…3 | The comment is at the top of the form but scrolls away with it, see deviations |
| TC-4.11-02 | Cancel after a change asks the unsaved-changes question; the Estimate stays Rejected | Passed | — | TC-4.11-02-step1…5 | |
| TC-4.11-03 | Save after Revise makes the Estimate Pending with the same number, created date and link; the link's end date doesn't move | Passed | — | TC-4.11-03-step1…4 | `Paint front door`, E-0005: same number, date and link; "works until 12/17/2026" unchanged. That the link really stops after 7 days is not checkable today |
| TC-4.11-04 | An open Customer page asks to refresh after Revise; the link then shows the new version with Approve and Reject | Passed | — | TC-4.11-04-step1…3, step4-customer, step4-app | `Paint back fence`, E-0006. The Customer page was in a second tab, 267 px wide; "This estimate was just updated." came about 30–45 s after Save (the page polls) |
| TC-4.11-05 | After a second rejection only the latest comment is shown, on the Estimate screen and in Revise | Passed | — | TC-4.11-05-step1…4 | E-0005, second comment `Can you start on Monday?` |
| TC-4.12-01 | The ⋯ menu of a Job whose Estimate is Approved or Rejected has no Delete job; there's no action to cancel an Estimate alone | Passed | — | TC-4.12-01-step1…5 | |
| TC-4.12-02 | Cancel job makes a Pending Estimate Canceled with no buttons; its link shows "This estimate was canceled." | Passed | — | TC-4.12-02-step1…5, step3-bottom | `Fix fence gate`, E-0007 |
| TC-4.12-03 | Cancel job makes an Approved and a Rejected Estimate Canceled; the Invoice is canceled too | Passed | — | TC-4.12-03-step1…4 | Estimates become Canceled (Approved E-0008 and Rejected E-0009). First run: Invoice I-0003 looked Pending; re-checked by hand: the Invoice becomes Canceled |
| TC-4.12-04 | Move to Active makes a Canceled Estimate Pending again, with Edit | Passed | — | TC-4.12-04-step1…4 | After Move to Active the Estimate shows **Generate link** again |
| TC-4.12-05 | After Move to Active an Estimate that was Approved is Pending: the earlier approval no longer counts | Passed | — | TC-4.12-05-step1…3 | `Clean gutters`: E-0008 Pending with Edit, next to Invoice I-0003 still Pending, see deviations |
| TC-4.12-06 | Delete job deletes its Pending Estimate; the link shows "This link has expired." | Passed | — | TC-4.12-06-step1…4 | `Patch drywall`, E-0010; the list went from 11 to 10 Estimates |
| TC-4.12-07 | A Job that becomes Completed keeps its Estimate Approved | Blocked | — | TC-4.12-07-blocked-invoice-screen | A Job becomes Completed when its Invoice is paid; the Invoice screen is blank, so it can't be paid or marked paid in cash |
| TC-4.13-01 | With no Estimates, Estimates & Invoices opens on the Estimates tab with "No estimates yet." and Add estimate | Failed | BUG-019 | none ([bug screenshot](../../bugs/epic-1/1.6-app-menu/bug-1.6-back-without-more-iphone.jpg)) | Run by QA-2 on the phones with the Provider C account. The header shows "‹" without "More" (Story 1.6, shared by all screens from More); the empty state and Add estimate as expected |
| TC-4.13-02 | The tab lists Estimates of every status, each as a card, grouped by created date, newest first | Passed | — | TC-4.13-02-step1, step1-middle, step2, step4 | "Today" (10 cards, all made today) and "Yesterday" (2 older ones). A heading with weekday and date ("Wed, Dec 2") is not checkable today: no Estimates are older than yesterday |
| TC-4.13-03 | An Estimate card shows the Job title, total, Customer, address, number and date, status and › | Passed | — | TC-4.13-03-step1, step2-3, step4 | |
| TC-4.13-04 | A tap on a card opens the Estimate screen with "‹ Estimates" and the same actions as from the Job | Passed | — | TC-4.13-04-step1…4 | Generate link on E-0012: "The link works until 12/17/2026." |
| TC-4.13-05 | Search finds Estimates by Customer name or Job title, in any order and case, and shows how many were found | Passed | — | TC-4.13-05-step1…6 | N = 12 |
| TC-4.13-06 | A search with no results shows "0 estimates found" and "No estimates found for 'gazebo'."; the number isn't searched | Passed | — | TC-4.13-06-step1…3 | Number searched: `E-0003` |
| TC-4.13-07 | Another Provider doesn't see Provider A's Estimates in the list or by their address | Passed | — | none | Run by QA-2 on the phones with the Provider B account: none of Provider A's Estimates, and the copied address shows a not-found message |
| TC-4.14-01 | Add estimate from the list opens the form with "‹ Estimates", the Job field and an empty For card | Failed | BUG-018 | TC-4.14-01-step1, step2, step3-discard, step3 | The back link reads "‹ Estima…". Everything else as expected |
| TC-4.14-02 | Choose job lists only Active Jobs with no Estimate and no Invoice, newest first | Failed | BUG-020 | TC-4.14-02-step1 | Three cards: `Trim hedges`, `Repair deck boards` (has an Invoice), `Mow the lawn`. `Wash windows` and the Jobs with an Estimate aren't listed |
| TC-4.14-03 | A job card shows the title, Customer, address and next Visit; missing ones aren't shown | Passed | — | TC-4.14-03-step1-2 | `Mow the lawn` has no address line. It has a "Next visit" line because a Job can't be saved without a Visit, so "no Next visit line" isn't checkable |
| TC-4.14-04 | Search jobs finds by title, Customer or address; nothing found says why | Blocked | — | TC-4.14-04-step1…5 | `customer b` and `oak` also find `Repair deck boards` (it shouldn't be listed at all; "b" matches "boards"). `hedges`, `gutter` and `fix ac` as expected |
| TC-4.14-05 | Choosing a job fills the Job field, the title under "Estimate" and the For card; another job can be chosen and the items stay | Passed | — | TC-4.14-05-step1…4 | |
| TC-4.14-06 | Save is active only when a Job is chosen and there is at least one Line item | Passed | — | TC-4.14-06-step1…5 | |
| TC-4.14-07 | After Save the list opens with the new Estimate on top; it is on the Job, and the Job leaves Choose job | Blocked | — | TC-4.14-07-step1…4 | Steps 1–3 passed: E-0014 `Trim hedges` $187.36 on top and on the Job. Step 4: Choose job lists `Repair deck boards` and `Mow the lawn`, not only `Mow the lawn`. The Job was opened by its address, not through the Jobs list |
| TC-4.14-08 | With no Job to choose, Add estimate shows "No jobs without an estimate or an invoice." and the form doesn't open | Blocked | — | TC-4.14-08-step1, step2, step2-choose-job, step2-no-jobs-message, step3-after-ok | Step 1 passed (E-0015 `Mow the lawn`). Step 2: the form opens, with `Repair deck boards` in Choose job. The message itself was seen before the 4.14 data was made, when no Job could get an Estimate: "No jobs without an estimate or an invoice." / "Create a new job first." / **OK**, and OK closed it with the list unchanged |

## Deviations between the cases and the stories

The story wins; the cases weren't changed.

- **"QA asked:" instead of "QA Customer A asked:"** (TC-4.9-04, TC-4.11-01, TC-4.11-05, TC-4.13-04). The app shows the first word of the Customer's name, as in the story's example "<first name> asked:". The cases expected the full name; treated as a pass, and the cases were updated to "QA asked:" after the run.
- **The comment in Revise isn't fixed on screen** (TC-4.11-01). It is the first thing in the form but scrolls away with it. The story says "pinned on top"; whether that means "fixed while scrolling" is a question for the BA. Treated as a pass.
- **A Job needs a Visit** (Story 3.1), so `Mow the lawn` (4.14 test data, "no Visit") was made with one, and the "no Next visit line" check of TC-4.14-03 couldn't be done. Past dates can't be chosen for a Visit.
- **"Made a day or more before"** (4.13 test data). The 4.8–4.12 Estimates were all made today, so "Today" has 10 cards and the older-day heading wasn't seen.
- **The "No jobs…" message also has ✕** (TC-4.14-08). The story says "with one **OK** button"; the pop-up has OK and a ✕ close in the corner. Not filed as a bug; a question for the BA.
- **Move to Active with an Invoice** (TC-4.12-05). After Move to Active the Estimate is Pending with **Edit** while its Invoice I-0003 is also Pending. Which of them the Customer should act on isn't decided in Epic 5 yet.
- **The "Link copied." toast** stays on screen after going to the Job screen (seen in TC-4.11-03). Not checked further.
- **Two header styles.** The Estimate screen opened from the list has "‹ Estimates" on its own row above "Estimate E-NNNN"; from the Job it is one row "‹ Job". The form opened from the list has one row and cuts the label (BUG-018).

## Test data

All made through the app; nothing was deleted except what this run made (`Patch drywall` in TC-4.12-06).

**Changed in the account**

- Company profile set to `QA Handy Services`, `(512) 555-0100`, `200 Main St, Austin, TX 78701`. Before: a one-word business name, phone `(222) 222-2222`, no address (the old name isn't written here because of the no-names rule; it is in the run's final report).
- Tax set to `Sales tax`, 8.25 %. Before: name `Qwertyuiopasdfgjklzxcvbnmqwr`, 1.2 %.
- Time zone not changed (Samoa).

**Customers and My Items**

- `QA Customer A`: `qa.customer.a@example.com`, `(512) 555-0147`, `14 Oak St, Austin, TX 78701`. The phone is the same as an existing Customer's, so the app asked "Save anyway".
- `QA Customer B`: `qa.customer.b@example.com`, no phone, no address.
- `QA Lakeside Rentals`: `qa.lakeside@example.com`, no phone, no address.
- My Items `AC repair` $150.00 Taxable and `Copper pipe 1/2"` $12.49 Not taxable.

**Jobs, Estimates and Invoices** (all for `QA Customer A` at 14 Oak St unless noted; each with a Visit)

| Job | Estimate | Status at the end | Used in |
|---|---|---|---|
| Fix AC unit | E-0003 | Approved; Invoice I-0001 Pending | 4.8 |
| Replace water heater | E-0004 | Rejected ("Can you do $150?") | 4.9 |
| Paint front door | E-0005 | Revised, rejected again ("Can you start on Monday?") | 4.11, 4.13-04 |
| Paint back fence | E-0006 | Revised, then Approved; Invoice I-0002 Pending | 4.11-04 |
| Fix fence gate | E-0007 | Canceled, back to Active; Pending | 4.12-02, 4.12-04 |
| Clean gutters | E-0008 | Approved, Canceled, back to Active; Pending; Invoice I-0003 Pending | 4.12-03, 4.12-05 |
| Install ceiling fan | E-0009 | Rejected, then Job Canceled; Canceled | 4.12-03, 4.13-03 |
| Patch drywall | E-0010 | Deleted with its Job | 4.12-06 |
| Replace door lock | E-0011 | Approved; Invoice I-0004 Pending | 4.12-07 (Blocked), 4.13 |
| Seal driveway cracks (`QA Lakeside Rentals`, no address) | E-0012 | Pending; link until 12/17/2026 | 4.13 |
| Replace the kitchen sink drain and both shutoff valves under the sink, then test for leaks | E-0013 | Pending, no link | 4.13 |
| Wash windows | — | Job Canceled | 4.14 |
| Trim hedges (Visit 12/15/2026, `Estimate visit`) | E-0014 | Pending, no link | 4.14 |
| Mow the lawn (`QA Customer B`, no address) | E-0015 | Pending, no link | 4.14 |
| Repair deck boards | — | Invoice I-0005 Pending (made with Add invoice) | 4.14 (waits for Story 5.6) |

The Estimates E-0001 and E-0002 and their Jobs were in the account before the run and weren't touched.
