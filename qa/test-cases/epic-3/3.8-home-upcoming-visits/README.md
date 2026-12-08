# Test cases: Story 3.8 Home: upcoming visits

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #[ ].
- AC numbers follow the order of the criteria in `epics.md`: AC1 Home first, AC2 the header date, AC3 the greeting with a business name, AC4 without it, AC5 "Welcome", AC6 the list, AC7 ended Visits, AC8 Completed and Canceled Jobs, AC9 fitting, AC10 "N of M", AC11 no count, AC12 the card, AC13 past midnight, AC14 "Overnight", AC15 a tap on a card, AC16 See all jobs, AC17 no Visits in 3 days, AC18 no Jobs, AC19 no signal, AC20 no create button, AC21 own data, AC22 no calendar or profit, AC23 and AC24 the Paid card (Could).
- **Test accounts:** `qa+mi1@[domain]` and, for TC-3.8-06, `qa+0107@[domain]`. Password `Plumber2026`.
- **Note:** the business name wraps to at most 2 lines, then "…" (BA decision, 30 Nov 2026, Design Note 3.8-T2 build), not one line as in `epics.md`.
- **Run status (2026-12-02):** all 7 cases passed on the iPhone (iPhone 12 Pro, iOS 27.2.1, Safari); Android not run yet.
- **Not tested here:** AC14 "Overnight": needs a Visit still going on after midnight (check on a later night); AC21 own data: covered by [TC-3.1-12](../3.1-add-job-new-job-form/TC-3.1-12.md); AC23 and AC24 the Paid card: Could, not built.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.8-01](TC-3.8-01.md) | The app opens on Home: Home active in the bar, today's date in the header, the greeting with or without the business name | AC1, AC2, AC3, AC4 | High |
| [TC-3.8-02](TC-3.8-02.md) | Home lists the Visits of Active Jobs today, tomorrow and the day after, nearest first, with "N of M"; ended Visits and Canceled Jobs aren't shown | AC6, AC7, AC8, AC10, AC11 | High |
| [TC-3.8-03](TC-3.8-03.md) | A Home card shows the day and time on the left, the purpose, "customer · address" and the job on the right; no arrow; past midnight has no mark | AC12, AC13 | High |
| [TC-3.8-04](TC-3.8-04.md) | Tapping a card opens the Job with "‹ Home"; See all jobs opens Jobs on Active | AC15, AC16 | High |
| [TC-3.8-05](TC-3.8-05.md) | Fitting: only full cards that fit, at least one; recounted on rotation; no Add job, calendar or profit on Home | AC9, AC20, AC22 | Medium |
| [TC-3.8-06](TC-3.8-06.md) | Empty states: jobs but no Visits in the next 3 days; no jobs at all | AC5, AC17, AC18 | Medium |
| [TC-3.8-07](TC-3.8-07.md) | Without a signal Home shows "Couldn't load." with Try again | AC19 | Medium |
