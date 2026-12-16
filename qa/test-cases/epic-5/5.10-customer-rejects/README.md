# Test cases: Story 5.10 Customer rejects the Invoice

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: 5.10/5.11-T1 #555 (server and emails), 5.10-T2 #556 (Reject on the Customer's page, and the answers on the Provider's screens).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Reject sheet, as Story 4.9; AC2 **Send** makes the Invoice Rejected; AC3 the Provider's Invoice screen; AC4 the email and the in-app notification; AC5 the Job's Invoice part.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Job `Fix bathroom fan`** for `QA Customer A` with the standard Invoice added in the Job, **Generate link** tapped and the link copied. TC-5.10-01 and TC-5.10-02 leave it Pending; TC-5.10-03 rejects it, and [5.11](../5.11-revise-rejected/README.md) uses the Rejected Invoice.
- **The 1,001-character text:** `1234567890` written 100 times, then `X`.
- **"QA asked:"** shows the first word of the Customer's name, as for Estimates (Story 4.9).
- **The in-app notification** (AC4) comes with Story 6.7; it isn't checked here.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.10-01](TC-5.10-01.md) | Reject opens "What would you like changed?"; Send is inactive while empty; ✕ sends nothing | AC1 | High |
| [TC-5.10-02](TC-5.10-02.md) | Over 1,000 characters Send shows "This is too long. Please shorten it." and sends nothing | AC1 | Medium |
| [TC-5.10-03](TC-5.10-03.md) | Send makes the Invoice Rejected; the page shows "You rejected this invoice on…" with no buttons, also later | AC2 | High |
| [TC-5.10-04](TC-5.10-04.md) | The Provider's Invoice screen shows the comment on top, Rejected and only Revise | AC3 | High |
| [TC-5.10-05](TC-5.10-05.md) | The Job's Invoice part shows Rejected; the Job stays Active | AC5 | Medium |
| [TC-5.10-06](TC-5.10-06.md) | The Provider gets an email with the Customer's comment | AC4 | Medium |

## Test run notes

- **Run on 2026-12-15** by QA-2 on staging: all cases Blocked: **Reject** on the Customer's Invoice page shows "Coming soon". Run them when Story 5.10 is on staging. [Run report](../../../test-runs/epic-5-2026-12-15/README.md).
