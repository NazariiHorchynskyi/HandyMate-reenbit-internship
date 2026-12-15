# Test cases: Story 4.9 Customer rejects the Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.9 Customer rejects the Estimate (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the "What would you like changed?" sheet; AC2 **Send** and the 1,000-character limit ("This is too long. Please shorten it." on **Send**, changed in `epics.md` on 15 Dec 2026); AC3 ✕; AC4 **Send** and the Customer's page; AC5 the Provider's Estimate screen and the Job's Estimate row; AC6 the email.
- **Test data, the Customer side, E-NNNN and dates:** see [Epic 4 test data](../README.md#test-data).
- **The 1,001-character text** for TC-4.9-02: `1234567890` 100 times, then `X`. Prepare it in Notes on the phone and copy it.
- **Checked in other stories:** AC6 (the email) in [4.10](../4.10-email-to-provider/README.md); **Revise** in [4.11](../4.11-revise-rejected/README.md).
- **Not tested here:** a comment of spaces only: the AC doesn't say whether it counts as text.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.9-01](TC-4.9-01.md) | Reject opens "What would you like changed?" with Send inactive; ✕ closes it and nothing changes | AC1, AC2, AC3 | High |
| [TC-4.9-02](TC-4.9-02.md) | Over 1,000 characters Send shows "This is too long. Please shorten it."; Send turns inactive again when the field is emptied | AC2 | Medium |
| [TC-4.9-03](TC-4.9-03.md) | Send makes the Estimate Rejected; the page shows "You rejected this estimate on…" and no buttons | AC4 | High |
| [TC-4.9-04](TC-4.9-04.md) | The Provider sees the Rejected label, the Customer's comment on top and only Revise | AC5 | High |

## Test run notes

- **Run on 2026-12-10** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): all cases Passed. TC-4.9-02 failed in the first run (the text was put in by JavaScript, which skips the limit) and passed when re-checked by hand. The comment shows as "QA asked: …", the first word of the Customer's name, as in the story's example. No bugs. [Run report](../../../test-runs/epic-4-2026-12-10/README.md).
- **15 Dec 2026:** Story 4.9 AC2 changed from "no more than 1,000 characters can be typed" to the message on **Send**, as built; TC-4.9-02 was rewritten for it. Re-run it with the next run.
