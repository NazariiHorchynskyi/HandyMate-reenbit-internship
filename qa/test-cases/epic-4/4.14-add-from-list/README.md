# Test cases: Story 4.14 Add an Estimate from the Estimates list

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.14 Add an Estimate from the Estimates list (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the form opened from the list; AC2 the Choose job sheet; AC3 which Jobs it lists; AC4 the job card; AC5 search; AC6 nothing found; AC7 a tap on a job; AC8 choosing another job; AC9 when **Save** is active; AC10 after **Save**; AC11 no Job to choose.
- **Test data:** see [Epic 4 test data](../README.md#test-data). Provider A has the Jobs of Stories 4.8–4.13, all with an Estimate. Before the run add, in this order:
  - `Wash windows` for `QA Customer A`, then **Cancel job** (Canceled, no Estimate: must not be listed);
  - `Trim hedges` for `QA Customer A`, Job address `14 Oak St, Austin, TX 78701`, a Visit on a later date with the purpose `Estimate visit`;
  - `Mow the lawn` for `QA Customer B` (no address), with a Visit (a Job can't be saved without one);
  - if Story 5.2 is built: `Repair deck boards` for `QA Customer A` with an Invoice added in the Job and no Estimate (must not be listed).
- **Texts not in the AC.** The unsaved-changes question is the one of My Items (Story 2.4): "Discard changes?" with **Keep editing** and **Discard**. How the Choose job sheet is closed without a choice isn't in the AC, so no case checks it.
- **Checked in other stories:** the rest of the form (items, tax, totals) in Stories 4.1–4.3.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.14-01](TC-4.14-01.md) | Add estimate from the list opens the form with "‹ Estimates", the Job field and an empty For card | AC1, AC9 | High |
| [TC-4.14-02](TC-4.14-02.md) | Choose job lists only Active Jobs with no Estimate and no Invoice, newest first | AC2, AC3 | High |
| [TC-4.14-03](TC-4.14-03.md) | A job card shows the title, Customer, address and next Visit; with no address, the address line isn't shown | AC4 | Medium |
| [TC-4.14-04](TC-4.14-04.md) | Search jobs finds by title, Customer or address; nothing found says why | AC5, AC6 | High |
| [TC-4.14-05](TC-4.14-05.md) | Choosing a job fills the Job field, the title under "Estimate" and the For card; another job can be chosen and the items stay | AC7, AC8 | High |
| [TC-4.14-06](TC-4.14-06.md) | Save is active only when a Job is chosen and there is at least one Line item | AC9 | High |
| [TC-4.14-07](TC-4.14-07.md) | After Save the list opens with the new Estimate on top; it is on the Job, and the Job leaves Choose job | AC10 | High |
| [TC-4.14-08](TC-4.14-08.md) | With no Job to choose, Add estimate shows "No jobs without an estimate or an invoice." and the form doesn't open | AC11 | High |

## Test run notes

- **Run on 2026-12-10** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-4.14-03, 05, 06 Passed; TC-4.14-01 and 02 Failed: [BUG-018](../../../bugs/epic-4/4.14-add-from-list/BUG-018.md) "‹ Estima…", [BUG-020](../../../bugs/epic-4/4.14-add-from-list/BUG-020.md) Choose job order (confirmed by hand). TC-4.14-04, 07, 08 Blocked: a Job with an Invoice and no Estimate stays in Choose job (and Save then shows "That job can't take an estimate any more. Choose another job.") until Invoices reach the Jobs list in Story 5.6. Retest them with 5.6. [Run report](../../../test-runs/epic-4-2026-12-10/README.md).
