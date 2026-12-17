# Test cases: Story 5.1 Invoice created automatically when the Estimate is approved

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #254. Tasks: 5.1-T1 #463 (server), 5.1-T2 #464 (the Invoice part of the Job screen).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Invoice is created on approval with the Estimate's items and tax; AC2 Pending, the next number, "Created MM/DD/YYYY · Due on receipt"; AC3 the Estimate can't be edited, no second Invoice; AC4 the Invoice part of the Job screen; AC5 one Estimate and one Invoice, the Customer's data from the Job; AC6 Line items and My Items don't change each other; AC7 tax, totals and "Set up tax rate"; AC8 no Photos; AC9 save errors; AC10 another Provider's Invoice; AC11 3 s on 4G.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Job `Replace garbage disposal`** for `QA Customer A` at `14 Oak St, Austin, TX 78701`: in the Job tap **Add estimate**, add the standard items, tap **Save**, then **Generate link** and **Copy link**. Every case uses this Job.
- **Not covered here:** AC3 "approved again" (needs Move to Active, Story 5.4); AC9 "changed on another device" (needs a second device); AC10 (checked in the API tests); AC11.
- **Already covered:** Line items never change My Items (TC-5.7-06). TC-5.1-04 checks the other way.
- **TC-4.8-04** (Blocked on 2026-12-10: the Invoice screen showed only its header) is covered by TC-5.1-01 and TC-5.1-02: close it after this run.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.1-01](TC-5.1-01.md) | Approving the Estimate creates a Pending Invoice with the next number | AC1, AC2, AC4 | High |
| [TC-5.1-02](TC-5.1-02.md) | The Invoice has the Estimate's items and tax and the Job's Customer; no Photos | AC1, AC2, AC5, AC8 | High |
| [TC-5.1-03](TC-5.1-03.md) | Once the Invoice exists, the Estimate can't be edited | AC3 | High |
| [TC-5.1-04](TC-5.1-04.md) | The Customer's data can't be edited on the Invoice; changes in My Items don't change it | AC5, AC6 | Medium |
| [TC-5.1-05](TC-5.1-05.md) | "Set up tax rate" on the Invoice when the tax rate isn't set | AC7 | Medium |
| [TC-5.1-06](TC-5.1-06.md) | Saving the Invoice with no signal keeps what was entered | AC9 | Medium |

## Test run notes

- **Run on 2026-12-16** by QA-1 on staging, iPhone 12 Pro (iOS 27.2.1, Safari): all six cases Passed; the new Invoice got I-0003. No bugs. Android not run yet.
