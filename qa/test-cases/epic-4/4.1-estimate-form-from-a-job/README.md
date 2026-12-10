# Test cases: Story 4.1 Estimate form from a Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #244.
- AC numbers follow the order of the criteria in `epics.md`: AC1 Add estimate opens the form, AC2 full screen and bottom-sheet pickers, AC3 the layout, AC4 "Number and date after Save", AC5 the blank form, AC6 the Customer from the Job, AC7 Save and Pending, AC8 the number and the created date, AC9 a deleted number isn't used again, AC10 the Estimate screen after Save, AC11 Cancel and "‹ Job" with changes, AC12 saving fails.
- **Test account:** `qa+mi1@[domain]`, password `Plumber2026`. Jobs J1–J7 and the rest: see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).
- **Not tested here:** "the Customer gets nothing until the Provider shares the link" (AC10): nothing to see in the app; it's checked with the link in Story 4.6.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.1-01](TC-4.1-01.md) | Add estimate opens a full-screen blank form filled from the Job; Save inactive | AC1, AC3, AC4, AC5, AC6 | High |
| [TC-4.1-02](TC-4.1-02.md) | With one item Save is active; the saved Estimate is Pending, gets a number and today's date, and opens its screen | AC2, AC7, AC8, AC10 | High |
| [TC-4.1-03](TC-4.1-03.md) | Numbers go up per Provider; the number of a deleted Estimate isn't used again | AC8, AC9 | Medium |
| [TC-4.1-04](TC-4.1-04.md) | Cancel and "‹ Job" close at once with no changes and ask "Discard changes?" with changes | AC11 | Medium |
| [TC-4.1-05](TC-4.1-05.md) | Saving without a signal keeps what was entered and shows Try again | AC12 | Medium |
