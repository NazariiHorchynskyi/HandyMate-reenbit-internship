# Test cases: Story 4.11 Revise a Rejected Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.11 Revise a Rejected Estimate (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the form with the comment pinned on top; AC2 **Save** makes it Pending with the same number, date and link; AC3 **Cancel** keeps it Rejected; AC4 the link shows the new version and an open page asks to refresh; AC5 the link's 7 days aren't extended; AC6 only the latest comment after a second rejection.
- **Test data, the Customer side, E-NNNN and dates:** see [Epic 4 test data](../README.md#test-data).
- **`Paint front door` must be shared a day before the run** (TC-4.11-03 checks that Revise doesn't move the link's end date, which can't be seen when the link was made today). While it is Pending, write down the date in "The link works until MM/DD/YYYY."; then reject it from the private tab with `Can you do $150?`.
- **Texts not in the AC.** No Delete in the Revise form comes from Story 4.4 (a Rejected Estimate has no Delete). The unsaved-changes question is the one of My Items (Story 2.4): "Discard changes?" with **Keep editing** and **Discard**.
- **Revised totals:** with `AC repair` × 1 only: Subtotal $150.00, Sales tax (8.25%) $12.38, Total $162.38.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.11-01](TC-4.11-01.md) | Revise opens the form with the Customer's comment pinned on top, the saved items and no Delete | AC1 | High |
| [TC-4.11-02](TC-4.11-02.md) | Cancel after a change asks the unsaved-changes question; the Estimate stays Rejected | AC3 | Medium |
| [TC-4.11-03](TC-4.11-03.md) | Save after Revise makes the Estimate Pending with the same number, created date and link; the link's end date doesn't move | AC2, AC5 | High |
| [TC-4.11-04](TC-4.11-04.md) | An open Customer page asks to refresh after Revise; the link then shows the new version with Approve and Reject | AC4 | High |
| [TC-4.11-05](TC-4.11-05.md) | After a second rejection only the latest comment is shown, on the Estimate screen and in Revise | AC6 | Medium |

## Test run notes

- **Run on 2026-12-10** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): all cases Passed. The link of `Paint front door` was made the same day, so TC-4.11-03 couldn't show that the end date doesn't move. The pinned comment scrolls away with the form (a question for the BA). No bugs. [Run report](../../../test-runs/epic-4-2026-12-10/README.md).
