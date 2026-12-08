# Test cases: Story 3.3 Visits on a Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #207.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the list, AC2 the Visit card, AC3 the Add visit sheet, AC4 the sheet on the New Job form, AC5 the field errors, AC6 a saved Visit, AC7 up to 5 Visits, AC8 Edit visit, AC9 Delete visit shown, AC10 "Delete this visit?", AC11 "Discard changes?", AC12 how a Visit is stored, AC13 the overlap warning, AC14 Completed and Canceled Jobs, AC15 a past Visit, AC16 scope limits, AC17 no signal, AC18 changed on another device, AC19 another Provider's Visit.
- **Test account:** `qa+mi1@[domain]`, password `Plumber2026`. Customers and Jobs from Stories 3.1 and 3.2.
- **Run status (2026-12-02):** iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine: TC-3.3-02, 03, 05, 06, 08 passed; TC-3.3-01 and 04 failed ([BUG-014](../../../bugs/epic-3/3.3-visits-on-a-job/BUG-014.md) (#396)); TC-3.3-07 step 3 to run on 2026-12-03; Android not run yet.
- **Not tested here:** AC12 (how a Visit is stored) and AC16 (no repeating Visits, no calendar invites): nothing to see on the screen; AC19 another Provider's Visit: a Visit has no URL of its own; the Job is checked in [TC-3.1-12](../3.1-add-job-new-job-form/TC-3.1-12.md). **TC-3.3-07** step 3 needs a Visit dated before today, so it can be run only on a later day.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.3-01](TC-3.3-01.md) | Add visit: the sheet, its fields and defaults; a valid Visit is saved with no message and shows on Home | AC3, AC6 | High |
| [TC-3.3-02](TC-3.3-02.md) | Visits are ordered by date, then start time; the card shows the date and time in bold, never "Today", the purpose in grey; past midnight has no mark; with 5 Visits Add visit is hidden | AC1, AC2, AC7 | High |
| [TC-3.3-03](TC-3.3-03.md) | The Visit form checks: each empty field, an end equal to the start, a purpose over 100 characters; spaces are trimmed; an end before the start is the next day | AC3, AC5 | High |
| [TC-3.3-04](TC-3.3-04.md) | On the New job form the Visit sheet replaces the form in the same sheet; past days can't be chosen; Save and Cancel bring the form back with everything kept | AC4, AC6 | High |
| [TC-3.3-05](TC-3.3-05.md) | Edit visit opens filled in and saves changes; Delete visit shows only with more than one Visit and asks "Delete this visit?" | AC8, AC9, AC10 | High |
| [TC-3.3-06](TC-3.3-06.md) | Changes in the Visit sheet ask "Discard changes?"; an overlapping time shows a warning and still saves | AC11, AC13 | Medium |
| [TC-3.3-07](TC-3.3-07.md) | Visits of a Canceled Job and a Visit with a past date are view only | AC14, AC15 | Medium |
| [TC-3.3-08](TC-3.3-08.md) | Saving a Visit on the Job screen: without a signal keeps what was typed with Try again; changed on another device shows Reload | AC17, AC18 | Medium |
