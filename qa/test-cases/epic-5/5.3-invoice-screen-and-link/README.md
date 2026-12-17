# Test cases: Story 5.3 Invoice screen, Generate link and Copy link

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #256. Tasks: 5.3-T1 #480 (the link API), 5.3-T2 #481 (the Invoice screen).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Pending Invoice screen; AC2 **Generate link**, "The link works until …", **Copy link** and "Link copied."; AC3 7 days, shared in any app, nothing sent, no Sent status; AC4 **Paid in cash** stays with a link; AC5 the link rules of Story 4.7; AC6 after 7 days **Generate link** again, the same link.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Job `Fix leaking faucet`** (made in TC-5.2-02): its Pending Invoice with the standard items and no link. TC-01…04 use it.
- **Job `Seal leaky window`** for TC-05: 7 days before the run (the link must be past its "works until" day) make the Job for `QA Customer A`, tap **Add invoice**, add the standard items, **Save**, **Generate link**, **Copy link** and keep the link.
- **AC3 "any app"** and **AC5 "opening inside messaging and email apps"** are not checked here: the link is opened in a private tab, as in the other Epic 5 cases.
- **Order of the number block:** "Invoice I-NNNN", "Created … · Due on receipt", then the Job title in bold, as the approved layouts and the app (`epics.md` Stories 4.6, 4.7, 5.3 and 5.9 changed to this order on 16 Dec 2026; was: the Job title before "Created").
- **What the Customer's page shows by status** is in [5.9](../5.9-customer-opens-and-pays/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.3-01](TC-5.3-01.md) | The Pending Invoice screen from the Job shows everything top to bottom | AC1 | High |
| [TC-5.3-02](TC-5.3-02.md) | From the Invoices list the back is "‹ Invoices" | AC1 | Medium |
| [TC-5.3-03](TC-5.3-03.md) | Generate link shows "The link works until …" and Copy link; Paid in cash stays | AC2, AC4 | High |
| [TC-5.3-04](TC-5.3-04.md) | The link opens without sign-in and shows the Customer's page only | AC3, AC5 | High |
| [TC-5.3-05](TC-5.3-05.md) | After 7 days the link stops; Generate link makes the same link work again | AC6 | Medium |

## Test run notes

- **Run on 2026-12-16** by QA-1 on staging, iPhone 12 Pro (iOS 27.2.1, Safari): TC-5.3-01…04 Passed on I-0004 of `Fix leaking faucet` (link "works until 12/23/2026"). No bugs. Android not run yet.
- **TC-5.3-05** not run yet: I-0006 of `Seal leaky window` got its link on 2026-12-16 ("works until 12/23/2026", the link is kept in Notes on the iPhone). Run it on 2026-12-24 or later.
