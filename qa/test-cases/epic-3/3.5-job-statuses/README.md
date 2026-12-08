# Test cases: Story 3.5 Job statuses: Active, Completed, Canceled

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

**⋯** in the cases is the button with three dots at the top right of the Job screen; it opens the Job menu.

- Story: 3.5 Job statuses · tasks #236 and #237 (the statuses on the server), #240 (the status chips, the **⋯** menu, Cancel job and Move to Active on the Job screen).
- AC numbers follow the order of the criteria in `epics.md`: AC1 three statuses only; AC2 a new Job is Active; AC3 a paid Invoice makes the Job Completed and records the payment date; AC4 no way to complete a Job by hand; AC5 a Completed Job has no **⋯**; AC6 the **⋯** menu of an Active Job; AC7 the "Cancel this job?" dialog and **Keep job**; AC8 **Cancel job**; AC9 the menu of a Canceled Job; AC10 **Move to Active**; AC11 no signal; AC12 changed on another device; AC13 Visits and Expenses stay; AC14 the status chips; AC15 statuses defined in one place.
- **Test account:** `qa+j1@[domain]`, password `Plumber2026`, with the Customers of [3.4](../3.4-job-screen/README.md) (`QA Customer A`, `QA Customer B`). TC-3.5-07 needs the account signed in on both phones at once.
- **Edit and Delete job aren't in the menu yet.** They come with Story 3.6; until then the menu of an Active Job has **Cancel job** and **Back to job** only. The full menu, with **Delete job** next to **Cancel job** (AC6), is checked in TC-3.6-01.
- **The menu has a ✕** (the shared bottom sheet, as on My Items), which the AC doesn't mention (design note of #240). Not a bug.
- **Checked in other stories:** AC1, AC2 and the Active chip of AC14 (a new Job is Active, light blue) in TC-3.4-02. TC-3.5-01 creates the Job `Repair porch steps` used by the next cases.
- **Not tested here:** AC15 (code, covered by developers); from AC8, that the Customer gets no email: emails aren't delivered from staging yet, so an empty inbox proves nothing; to add when they are. The cancel date in the Canceled tab, cleared by Move to Active and new after a second cancel (AC8, AC10): needs two days, not checked. AC3 and AC5 (a paid Invoice makes the Job Completed) and, from AC8 and AC10, what happens to the Estimate and Invoice: Estimates and Invoices aren't built yet.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.5-01](TC-3.5-01.md) | The ⋯ menu of an Active Job has Cancel job and Back to job, and nothing marks the Job Completed | AC4, AC6 | High |
| [TC-3.5-02](TC-3.5-02.md) | "Cancel this job?" shows its text and buttons; Keep job changes nothing | AC7 | High |
| [TC-3.5-03](TC-3.5-03.md) | Cancel job makes the Job Canceled with a red chip; Visits stay; no message | AC8, AC13, AC14 | High |
| [TC-3.5-04](TC-3.5-04.md) | The ⋯ menu of a Canceled Job has only Move to Active and Back to job | AC9 | High |
| [TC-3.5-05](TC-3.5-05.md) | Move to Active works at once, with no question; Visits stay and Add visit is back | AC10, AC13 | High |
| [TC-3.5-06](TC-3.5-06.md) | Without a connection, Cancel job and Move to Active keep the status and show "Couldn't save…" with Try again | AC11 | High |
| [TC-3.5-07](TC-3.5-07.md) | Canceling a Job changed on the other phone asks to reload | AC12 | Medium |

## Test run notes

- Run in one sitting where possible: the staging database pauses after 15 minutes without activity and has a monthly free limit.
- **Run on 2026-12-02** by QA-2 on both phones: all cases Passed, no bugs.
