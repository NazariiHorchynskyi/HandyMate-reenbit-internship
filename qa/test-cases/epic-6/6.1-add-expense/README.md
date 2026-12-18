# Test cases: Story 6.1 Add an expense to a Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: #258. Tasks: 6.1-T1 #581 (the Expense model and the add API), 6.1-T2 #582 (the New expense sheet and a basic Expenses part).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the sheet opens; AC2 two required fields, Cancel and Save; AC3 the name hint; AC4 the amount hint; AC5 one line, up to 100 characters, trimmed; AC6 the limit checked on Save; AC7 Amount; AC8 the errors on Save; AC9 the errors update while typing; AC10 Save adds the expense; AC11 "Discard changes?"; AC12 any Job status; AC13 saving fails; AC14 no expense on the Customer's pages; AC15 another Provider's Job.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data).
- **Jobs:** `Replace thermostat` (Active, no Estimate, no Invoice, no expenses) for TC-6.1-01…03 and 07; `Fix porch light` (the same) for TC-6.1-04…06 and 09; `Clean AC filters` (the standard Invoice added in the Job, then **Paid in cash**, so the Job is Completed) and `Check water heater` (Canceled) for TC-6.1-08.
- **The sheet title is "New expense"** (BUG-029, agreed with the client, 17 Dec 2026). The 6.1-T2 build said "Add expense"; BUG-029 was fixed on `main` on 18 Dec 2026 (PR #679). Until the fix is on staging, "Add expense" is a known failure, not a new bug.
- **AC14** (no expense on the Customer's pages) is checked in [TC-6.4-07](../6.4-job-profit/TC-6.4-07.md), together with the Profit.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.1-01](TC-6.1-01.md) | Add expense opens the "New expense" sheet with two required fields, their hints, Cancel and Save | AC1, AC2, AC3, AC4 | High |
| [TC-6.1-02](TC-6.1-02.md) | Save adds the expense at the bottom of the list and changes the Total at once, with no message | AC5, AC10 | High |
| [TC-6.1-03](TC-6.1-03.md) | Save with wrong fields shows the errors in place of the hints; they update while typing; nothing is saved | AC8, AC9 | High |
| [TC-6.1-04](TC-6.1-04.md) | An Expense name over 100 characters isn't cut off and shows "This is too long. Please shorten it." on Save; 100 characters save | AC5, AC6, AC8 | Medium |
| [TC-6.1-05](TC-6.1-05.md) | A name with a line break shows "Keep the expense name on one line." and isn't saved on two lines | AC8 | Low |
| [TC-6.1-06](TC-6.1-06.md) | Amount shows "$" and takes up to $999,999.99 with 2 decimals; a letter, a minus, a third decimal or a bigger value can't be typed | AC7 | Medium |
| [TC-6.1-07](TC-6.1-07.md) | Cancel or ✕ after typing asks "Discard changes?"; with nothing typed the sheet just closes | AC11 | Medium |
| [TC-6.1-08](TC-6.1-08.md) | Expenses can be added to a Completed and a Canceled Job | AC12 | Medium |
| [TC-6.1-09](TC-6.1-09.md) | Save with no signal shows the red banner with Try again and keeps what was typed | AC13 | Medium |
| [TC-6.1-10](TC-6.1-10.md) | Another Provider can't open Provider A's Job or its expenses | AC15 | Medium |
