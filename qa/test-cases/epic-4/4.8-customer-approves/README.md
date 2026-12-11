# Test cases: Story 4.8 Customer approves the Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.8 Customer approves the Estimate (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the "Approve this estimate?" pop-up; AC2 **Not yet**; AC3 **Yes, approve** and the Customer's page; AC4 the Provider's Estimate screen and the Job's Estimate row; AC5 the Pending Invoice; AC6 the email; AC7 no Edit or Delete after approval.
- **Test data, the Customer side, E-NNNN and dates:** see [Epic 4 test data](../README.md#test-data).
- **The pop-up layout isn't in the AC.** It must show the number, the business name and the total; their order and wording aren't fixed.
- **Needs another story:** TC-4.8-04 needs Story 5.1 (Pending Invoice from an approved Estimate). Until it's built, mark the case Blocked.
- **Checked in other stories:** AC6 (the email) in [4.10](../4.10-email-to-provider/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.8-01](TC-4.8-01.md) | Approve asks "Approve this estimate?" with the number, business name and total; Not yet changes nothing | AC1, AC2 | High |
| [TC-4.8-02](TC-4.8-02.md) | Yes, approve makes the Estimate Approved; the page shows "✓ You approved this estimate on…" and no buttons | AC3 | High |
| [TC-4.8-03](TC-4.8-03.md) | The Provider sees the Approved label and "Approved on MM/DD/YYYY" with no buttons, from the Job and from the Estimates list | AC4, AC7 | High |
| [TC-4.8-04](TC-4.8-04.md) | Approving creates a Pending Invoice on the Job with the same items and tax | AC5 | High |

## Test run notes

- **Run on 2026-12-10** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-4.8-01…03 Passed; TC-4.8-04 Blocked (the Invoice screen shows only the header, so the items and tax can't be compared). No bugs. Details and screenshots: [run report](../../../test-runs/epic-4-2026-12-10/README.md).
