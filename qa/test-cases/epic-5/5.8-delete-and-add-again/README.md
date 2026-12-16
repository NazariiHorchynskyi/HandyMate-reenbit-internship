# Test cases: Story 5.8 Delete a Pending Invoice and add it again

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #440. Tasks: 5.7/5.8-T1 #529 (server), 5.7/5.8-T2 #530 (screen and form).
- AC numbers follow the order of the criteria in `epics.md`: AC1 **Delete** only in the form of a Pending Invoice; AC2 the pop-up; AC3 **Keep invoice**; AC4 **Delete** and where it returns; AC5 the deleted link; AC6 **Add invoice** again from an Approved Estimate; AC7 a new number; AC8 the Estimate stays locked, the new Invoice works as usual.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Jobs**, each for `QA Customer A`:
  - `Fix ceiling leak`: in the Job **Add invoice**, `AC repair` × 1 and `Copper pipe 1/2"` × 2, **Save**, **Generate link**, copy the link (TC-5.8-01 … TC-5.8-03, TC-5.8-05);
  - `Hang shelves`: an Invoice added from the Invoices list (Story 5.6), standard items (TC-5.8-04);
  - `Replace faucet`: the standard Estimate, shared and approved by the Customer, so it has an Invoice made by Story 5.1 (TC-5.8-06, TC-5.8-07).
- **Rejected and Paid Invoices have no Edit,** so no form and no Delete: checked in [TC-5.9-05](../5.9-customer-opens-and-pays/TC-5.9-05.md) and [TC-5.10-04](../5.10-customer-rejects/TC-5.10-04.md).
- **"No estimate yet." and Add estimate back after Delete** (TC-5.8-03) isn't in the 5.8 AC: it is the empty Estimate part of Story 3.4, and only a Job with an Invoice hides Add estimate (Story 5.2).
- **Paid in cash** (TC-5.8-07) is built in 5.10-T2 (#556, Story 8.9); until it is on staging, skip that step.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.8-01](TC-5.8-01.md) | Delete isn't on the Invoice screen; it is in the form of a Pending Invoice | AC1 | High |
| [TC-5.8-02](TC-5.8-02.md) | Delete asks "Delete this invoice?" with Keep invoice first; Keep invoice changes nothing | AC2, AC3 | High |
| [TC-5.8-03](TC-5.8-03.md) | Delete from the Job returns to the Job with "No invoice yet." | AC4 | High |
| [TC-5.8-04](TC-5.8-04.md) | Delete from the Invoices list returns to the list without the Invoice | AC4 | Medium |
| [TC-5.8-05](TC-5.8-05.md) | The link of a deleted Invoice shows "This link has expired." | AC5 | High |
| [TC-5.8-06](TC-5.8-06.md) | With an Approved Estimate, Add invoice makes a new Pending Invoice at once with a new number | AC6, AC7 | High |
| [TC-5.8-07](TC-5.8-07.md) | The Estimate stays locked; the new Invoice can be edited, shared and paid in cash | AC8 | Medium |

## Test run notes

- **Run on 2026-12-15** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-5.8-01…06 Passed; TC-5.8-07 Blocked (**Paid in cash** shows "Coming soon"). No bugs. [Run report](../../../test-runs/epic-5-2026-12-15/README.md).
