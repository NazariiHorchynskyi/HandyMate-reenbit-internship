# Test cases: Story 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #257. Task: 5.4-T1 #482 (the Invoice follows its Job).
- AC numbers follow the order of the criteria in `epics.md`: AC1 a Paid Invoice can't be changed and has no buttons; AC2 Cancel job makes the Invoice Canceled; AC3 a Job with a Paid Invoice is Completed and can't be canceled; AC4 Move to Active makes the Estimate and the Invoice Pending; AC5 the link shows "This link has expired." until **Generate link**, then the same link; AC6 the Estimate no longer changes the Invoice; AC7 the grey line on a Pending or Rejected Estimate while the Job has an Invoice.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Jobs:**
  - `Fix leaking faucet` (TC-01, 02): no Estimate, the Pending Invoice of TC-5.2-02 with the link of TC-5.3-03;
  - `Replace garbage disposal` (TC-03…05): the Approved Estimate and its Invoice of TC-5.1-01;
  - `Fix ceiling fan` (TC-06), for `QA Customer A` with one Visit: **Add estimate** with the standard items, **Save**, **Generate link**, approve it from the link (the Invoice is made, Story 5.1); then **…** › **Cancel job** and **…** › **Move to Active**.
- **Paid** is made with **Paid in cash** (Story 5.10); paying from the link is in [5.9](../5.9-customer-opens-and-pays/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.4-01](TC-5.4-01.md) | Cancel job makes its Pending Invoice Canceled; the link says so | AC2 | High |
| [TC-5.4-02](TC-5.4-02.md) | Move to Active makes the Invoice Pending; its link works again only after Generate link, the same link and number | AC4, AC5 | High |
| [TC-5.4-03](TC-5.4-03.md) | Back to Active, the approved Estimate is Pending again and can't be changed while the Job has an Invoice | AC4, AC7 | High |
| [TC-5.4-04](TC-5.4-04.md) | When the Customer approves the Estimate again, no new Invoice is made; the Invoice can be paid | AC6 | High |
| [TC-5.4-05](TC-5.4-05.md) | A Paid Invoice has no buttons; the Job is Completed and can't be canceled | AC1, AC3 | High |
| [TC-5.4-06](TC-5.4-06.md) | After Move to Active a rejected Estimate leaves the Invoice Pending; Revise comes back only after the Invoice is deleted | AC6, AC7 | Medium |

## Test run notes

- **Run on 2026-12-16** by QA-1 on staging, iPhone 12 Pro (iOS 27.2.1, Safari): all six cases Passed. `Fix leaking faucet` I-0004 canceled and back to Active, its link works again until 12/23/2026; `Replace garbage disposal` E-0010 approved again, I-0003 Paid in cash, the Job Completed; `Fix ceiling fan` E-NNNN Rejected ("Too late"), its Invoice I-0007 deleted. No bugs. Android not run yet.
- **To change later (BA):** the look of the grey line with the lock "To change this estimate, delete the invoice first." (TC-03, TC-06); how is not decided yet.
