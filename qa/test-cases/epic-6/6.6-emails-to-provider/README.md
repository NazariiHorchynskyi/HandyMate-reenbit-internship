# Test cases: Story 6.6 Emails to the Provider

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Task: 6.6-T1 #586 (the new email layout, the link to the Job and the Invoice emails).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the four events and subjects; AC2 the name and number in the subject; AC3 the sender and the address; AC4 the body; AC5 the link opens the Job; AC6 the link is plain text and the only one; AC7 no email for the Provider's own actions; AC8 no email to the Customer; AC9 a failed email doesn't undo the answer.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data). The emails go to the account email of Provider A.
- **Jobs:** `Service furnace` (the standard Estimate shared) for TC-6.6-01 and 05; `Fix leaking tap` (the standard Estimate shared) for TC-6.6-02 and 06; `Replace smoke detector` (the standard Invoice added in the Job and shared) for TC-6.6-03; `Install water filter` (the same) for TC-6.6-04; TC-6.6-07 uses these Jobs after the others.
- **Agreed changes to the story** (design note of 6.6-T1): the email has **no** last line "You get this email because … uses HandyMate." (BA decision, 15 Dec 2026), and the Customer's name is the one saved on the document (BA decision, 15 Dec 2026).
- **AC9** (the email can't be sent) can't be made to happen on staging by hand; the server tests cover it.
- The in-app notification of the same events is checked in [6.7](../6.7-notifications/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.6-01](TC-6.6-01.md) | An approved Estimate sends one email with the subject, the box, the link and no footer line | AC1, AC2, AC3, AC4, AC6 | High |
| [TC-6.6-02](TC-6.6-02.md) | A rejected Estimate sends an email with the Customer's comment and the next step | AC1, AC4 | High |
| [TC-6.6-03](TC-6.6-03.md) | A rejected Invoice sends an email with the Customer's comment | AC1, AC4 | Medium |
| [TC-6.6-04](TC-6.6-04.md) | An Invoice paid through the link sends an email that the Job is Completed | AC1, AC4 | High |
| [TC-6.6-05](TC-6.6-05.md) | The link opens the Job, after the sign-in screen when signed out; it holds no sign-in token | AC5 | High |
| [TC-6.6-06](TC-6.6-06.md) | The link of a deleted Job shows "This job no longer exists." | AC5, AC7 | Medium |
| [TC-6.6-07](TC-6.6-07.md) | The Provider's own actions send no email, and the Customer never gets one | AC7, AC8 | Medium |
