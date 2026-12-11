# Test cases: Story 4.10 Email to the Provider when the Customer answers

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.10 Email to the Provider when the Customer answers (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the email on approval; AC2 the email on rejection; AC3 no button; AC4 an email that isn't delivered.
- **Inbox:** the account emails of Provider A arrive in the team's Gmail test inbox; open it in the **Gmail** app on both phones. The email must arrive within 1 minute, in the inbox and not in Spam (test plan, section 3).
- **The date in the email** is today's date; its format isn't in the AC.
- **Test data, the Customer side, E-NNNN and dates:** see [Epic 4 test data](../README.md#test-data).
- **Not tested here:** AC4 (an email that isn't delivered): nothing happens in the MVP, so there is nothing to check. Outlook and iCloud inboxes (test plan R3).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.10-01](TC-4.10-01.md) | Approval sends the Provider "QA Customer A approved estimate E-NNNN" with the Job, total and date, and no button | AC1, AC3 | High |
| [TC-4.10-02](TC-4.10-02.md) | Rejection sends the Provider "QA Customer A rejected estimate E-NNNN" with the Job, total, date and the comment | AC2, AC3 | High |

## Test run notes

- **Run on 2026-12-10** by QA-2 on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): both cases Passed; the emails arrived in the inbox with the expected subject and text and no button. No bugs. [Run report](../../../test-runs/epic-4-2026-12-10/README.md).
