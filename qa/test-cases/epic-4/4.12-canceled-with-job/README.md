# Test cases: Story 4.12 Estimate canceled with its Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.12 Estimate canceled with its Job (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- **⋯** in the cases is the button with three dots at the top right of the Job screen; it opens the Job menu.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the **⋯** menu when the Estimate isn't Pending; AC2 **Cancel job** cancels the Estimate in any status, and the Invoice; AC3 no separate action to cancel an Estimate; AC4 a Canceled Estimate and its link; AC5 **Move to Active** makes the Estimate Pending; AC6 a Completed Job doesn't change the Estimate; AC7 **Delete job** deletes a Pending Estimate.
- **Test data, the Customer side, E-NNNN and dates:** see [Epic 4 test data](../README.md#test-data). Jobs for `QA Customer A`, each with the standard Estimate, made before the run:
  - `Fix fence gate`: Pending, link generated and copied.
  - `Clean gutters`: shared and approved by the Customer from the link (with the Pending Invoice of Story 5.1, if built).
  - `Install ceiling fan`: shared and rejected by the Customer with `Can you do $150?`.
  - `Patch drywall`: Pending, link generated and copied.
  - `Replace door lock`: shared and approved (TC-4.12-07 only).
- **Needs other stories:** the Invoice steps of TC-4.12-03 need Story 5.1; TC-4.12-07 needs Story 8.9 (Paid in cash). Until they are built, skip those steps or mark the case Blocked.
- **Not tested here:** whether the old link works again after **Move to Active**: the AC doesn't say (for Invoices, the Epic 5 stories say it shows "This link has expired." until **Generate link**); to ask the BA. What happens to the Invoice when the Estimate is approved again after **Move to Active**: not decided yet (Epic 5).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.12-01](TC-4.12-01.md) | The ⋯ menu of a Job whose Estimate is Approved or Rejected has no Delete job; there's no action to cancel an Estimate alone | AC1, AC3 | High |
| [TC-4.12-02](TC-4.12-02.md) | Cancel job makes a Pending Estimate Canceled with no buttons; its link shows "This estimate was canceled." | AC2, AC4 | High |
| [TC-4.12-03](TC-4.12-03.md) | Cancel job makes an Approved and a Rejected Estimate Canceled; the Invoice is canceled too | AC2, AC4 | High |
| [TC-4.12-04](TC-4.12-04.md) | Move to Active makes a Canceled Estimate Pending again, with Edit | AC5 | High |
| [TC-4.12-05](TC-4.12-05.md) | After Move to Active an Estimate that was Approved is Pending: the earlier approval no longer counts | AC5 | High |
| [TC-4.12-06](TC-4.12-06.md) | Delete job deletes its Pending Estimate; the link shows "This link has expired." | AC7 | High |
| [TC-4.12-07](TC-4.12-07.md) | A Job that becomes Completed keeps its Estimate Approved | AC6 | Medium |

## Test run notes

- **Run on 2026-12-10** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-4.12-01…06 Passed (TC-4.12-03 re-checked by hand: the Invoice becomes Canceled); TC-4.12-07 Blocked (the Invoice screen is blank, so it can't be paid). No bugs. [Run report](../../../test-runs/epic-4-2026-12-10/README.md).
