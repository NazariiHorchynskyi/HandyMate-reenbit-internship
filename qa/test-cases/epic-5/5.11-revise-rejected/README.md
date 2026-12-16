# Test cases: Story 5.11 Revise a Rejected Invoice

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: 5.10/5.11-T1 #555 (server); the client task of Revise: add the number.
- AC numbers follow the order of the criteria in `epics.md`: AC1 **Revise** opens the form with the comment pinned; AC2 **Save** active also with no changes; AC3 **Save**: Pending, same number and link, a new 7 days, **Copy link**; AC4 **Cancel** keeps it Rejected; AC5 the open page shows the banner; AC6 one link, the latest version; AC7 a second Reject shows only the latest comment; AC8 Rejected and paid in cash.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Job `Fix bathroom fan`**: the Invoice rejected with `Can you do $170?` in [TC-5.10-03](../5.10-customer-rejects/TC-5.10-03.md); its link is copied.
- **Job `Clean chimney`** for `QA Customer A` (TC-5.11-06): the standard Invoice added in the Job, **Generate link**, rejected from the link with `Wrong address`.
- **No Delete in the Revise form:** a Rejected Invoice can't be deleted (Story 5.8 AC1).
- **Paid in cash** (TC-5.11-06) is Story 8.9, built in 5.10-T2 (#556).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.11-01](TC-5.11-01.md) | Revise opens the Invoice form with the comment pinned on top; Save is active with no changes | AC1, AC2 | High |
| [TC-5.11-02](TC-5.11-02.md) | Cancel keeps the Invoice Rejected | AC4 | Medium |
| [TC-5.11-03](TC-5.11-03.md) | Save makes the Invoice Pending with the same number and link, a new 7 days and Copy link | AC3, AC6 | High |
| [TC-5.11-04](TC-5.11-04.md) | The Customer's open page shows "This invoice was just updated."; Refresh shows Reject and Pay | AC5, AC6 | High |
| [TC-5.11-05](TC-5.11-05.md) | After a second Reject only the latest comment is shown, on the screen and in Revise | AC7 | Medium |
| [TC-5.11-06](TC-5.11-06.md) | A Rejected Invoice paid in cash: Revise, Save, then Paid in cash | AC8 | Medium |

## Test run notes

- **Run on 2026-12-15** by QA-2 on staging: all cases Blocked: they need a Rejected Invoice (Story 5.10). Run them when Stories 5.10 and 5.11 are on staging. [Run report](../../../test-runs/epic-5-2026-12-15/README.md).
