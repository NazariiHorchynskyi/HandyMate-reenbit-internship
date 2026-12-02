# Test cases: Story 3.7 Jobs list: tabs, groups and search

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 3.7 Jobs list · task #309 (the Jobs list endpoint) and the Jobs list screen (in `main` on 2026-12-02). The cases are written from `epics.md`; check the texts against the app on the first run.
- **Bugs:** [BUG-010](../../../bugs/epic-3/3.7-jobs-list/BUG-010.md) (TC-3.7-02: the empty Active and Canceled tabs don't say "yet").
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Jobs screen; AC2 a row in the Active tab; AC3 a tap on a row; AC4 the groups of the Active tab; AC5 **Not paid**; AC6 the Completed tab; AC7 the Canceled tab; AC8 about 5 Jobs on one screen; AC9 search; AC10 empty tabs; AC11 a search with no match; AC12 usable within 3 s on 4G; AC13 large text and 200% zoom; AC14 only my own Jobs.
- **Test accounts:** `qa+jl1@[domain]` with the Jobs below; `qa+jl2@[domain]`, a new account with no Jobs, for TC-3.7-02; B `qa+5@[domain]` for data isolation. Password `Plumber2026`. The time zone in Settings is the phone's.
- **Customers** in `qa+jl1`: `QA Customer A`, phone `(512) 555-0147`, Address `14 Oak St, Austin, TX 78701`; `QA Customer B`, no phone, no Address.
- **Run day.** The groups depend on the day of the week: the cases are run on a **Wednesday**, called D below (D+1 is Thursday, D+5 the next Monday). All Jobs are created on D.

**Jobs in `qa+jl1@[domain]`** (Visit times 9:00 AM–10:00 AM unless given):

| Job description | Customer | Visits (day, purpose) | Created and changed | Expected in Active |
|---|---|---|---|---|
| `Fix leaking tap` | A | D 3:00 PM–4:00 PM `Replace washer` | D | Today |
| `Mow the lawn` | B | D+1 `First cut` | D | Tomorrow |
| `Paint the porch` | A | D+3 `First coat`, D+4 `Second coat` | D | Later this week, with D+3 and `First coat` |
| `Patch drywall` | B | D+2 `Patch and sand` | D, canceled on D | (Canceled) |
| `Install ceiling fan` | B | D+5 `Install` | D | Next week, first |
| `Replace water heater` | A | D+11 with the long purpose `Remove the old water heater, haul it away, check the gas line and the venting before the new install` | D | Next week, second |
| `Service the AC unit` | B | D+12 `Yearly service` | D | Upcoming, first |
| `Repair fence` | A | D+30 `Measure` | D | Upcoming, second |

- **The bell isn't checked.** AC1 says there is no notification bell (Story 1.6), but the app shows one; agreed on 2 Dec 2026 not to treat it as a bug.
- **Not tested here:** AC12 (3 s at p75 needs measuring tools, out of scope: test plan §2.2); AC8 (about 5 Jobs on one screen) and AC13 (large text and 200% zoom): not checked. AC5 (**Not paid**), AC6 (the Completed tab) and AC7 (the Canceled tab, sorted by cancel date) need Jobs from earlier days or payments on different days: not checked here.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.7-01](TC-3.7-01.md) | Jobs has the title, the Active, Completed and Canceled tabs and search, with no New Job or Estimates button | AC1 | High |
| [TC-3.7-02](TC-3.7-02.md) | Each empty tab shows its own text | AC10 | Medium |
| [TC-3.7-03](TC-3.7-03.md) | An Active row shows the description, Customer, address, visit date and purpose; a tap opens the Job | AC2, AC3 | High |
| [TC-3.7-04](TC-3.7-04.md) | Active Jobs are grouped Today, Tomorrow, Later this week, Next week, Upcoming by their next Visit, nearest first | AC4 | High |
| [TC-3.7-05](TC-3.7-05.md) | Search by part of the description, the Customer's name or phone looks only in the open tab | AC9 | High |
| [TC-3.7-06](TC-3.7-06.md) | A search with no match shows "No jobs found for 'gutter'." and nothing else | AC11 | Medium |
| [TC-3.7-07](TC-3.7-07.md) | The Jobs list shows only the signed-in Provider's Jobs | AC14 | High |

## Test run notes

- Run in one sitting where possible: the staging database pauses after 15 minutes without activity and has a monthly free limit.
- **Run on 2026-12-02** by QA-2 on both phones: all cases Passed except TC-3.7-02, Failed on both phones: the empty Active tab says "No active jobs." and the empty Canceled tab "No canceled jobs.", without "yet"; the Completed tab is right ([BUG-010](../../../bugs/epic-3/3.7-jobs-list/BUG-010.md)).
