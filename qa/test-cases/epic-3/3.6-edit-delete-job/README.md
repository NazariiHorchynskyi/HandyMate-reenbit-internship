# Test cases: Story 3.6 Edit or delete a Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

**⋯** in the cases is the button with three dots at the top right of the Job screen; it opens the Job menu.

- Story: 3.6 Edit or delete a Job · task #307 (the Edit and Delete endpoints) and the Edit and Delete screens.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the **⋯** menu of an Active Job; AC2 the menu of a Canceled Job; AC3 a Completed Job has no **⋯**; AC4 the menu closes; AC5 Job rows in the Jobs list have no **⋯**; AC6 the Edit sheet; AC7 the field rules; AC8 **Save**; AC9 "Discard changes?"; AC10 **Delete job** shown; AC11 **Delete job** hidden; AC12 the dialog texts; AC13 **Delete job** and **Keep job** in the dialog; AC14 the Customer stays; AC15 no signal; AC16 changed on another device.
- **Test account:** `qa+j1@[domain]`, password `Plumber2026`, with the Customers of [3.4](../3.4-job-screen/README.md) (`QA Customer A`, `QA Customer B`). TC-3.6-10 needs the account signed in on both phones at once.
- **Texts not in the AC.** AC7 says the description can't be empty or spaces only, without a text; the cases expect "Add a job description.", as on the New Job form (Story 3.1). The Address limit (250 characters, "This is too long. Please shorten it.") comes from Story 3.1 too.
- **Checked in other stories:** AC2 (the menu of a Canceled Job) in TC-3.5-04; AC5 (no **⋯** on Job rows) in TC-3.7-03.
- **Not tested here:** AC3 (a Completed Job needs a paid Invoice); AC11 and the AC12 dialog texts for a Job with documents or Expenses: Estimates, Invoices and Expenses aren't built yet.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.6-01](TC-3.6-01.md) | The ⋯ menu of an Active Job with no documents shows the description, Edit, Delete job, Cancel job and Back to job | AC1, AC10 | High |
| [TC-3.6-02](TC-3.6-02.md) | Back to job, a tap outside and a swipe down close the menu and change nothing | AC4 | Medium |
| [TC-3.6-03](TC-3.6-03.md) | Edit opens with the current values; Save shows the new description and address with no message | AC6, AC8 | High |
| [TC-3.6-04](TC-3.6-04.md) | Edit refuses an empty or spaces-only description and saves nothing | AC7 | High |
| [TC-3.6-05](TC-3.6-05.md) | Edit: a description over 100 characters shows "This is too long. Please shorten it." on Save | AC7 | High |
| [TC-3.6-06](TC-3.6-06.md) | Edit: the Address isn't required and changes only this Job | AC7 | Medium |
| [TC-3.6-07](TC-3.6-07.md) | "Discard changes?" asks before changes are lost; without changes the sheet closes at once | AC9 | Medium |
| [TC-3.6-08](TC-3.6-08.md) | A Job with only Visits is deleted after "Delete this job?"; its Customer stays | AC12, AC13, AC14 | High |
| [TC-3.6-09](TC-3.6-09.md) | Without a connection, Save keeps what was typed, and Try again saves it | AC15 | High |
| [TC-3.6-10](TC-3.6-10.md) | Saving over a change made on the other phone asks to reload | AC16 | Medium |

## Test run notes

- Run in one sitting where possible: the staging database pauses after 15 minutes without activity and has a monthly free limit.
- **Run on 2026-12-02** by QA-2 on both phones: all cases Passed, no bugs.
