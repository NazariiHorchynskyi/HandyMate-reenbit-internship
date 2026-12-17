# Test cases: Story 5.2 Add an invoice in a Job without an Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #255. Tasks: 5.2-T1 #478 (server), 5.2-T2 #479 (the Invoice form and Add invoice on the Job screen).
- AC numbers follow the order of the criteria in `epics.md`: AC1 "No invoice yet." and **Add invoice** on an Active Job with no documents; AC2 the "New invoice" form; AC3 the empty form; AC4 Save; AC5 "No estimate." and no **Add estimate**; AC6 no **Add invoice** with a Pending or Rejected Estimate; AC7 the Job gets a document meanwhile; AC8 the Job is deleted meanwhile; AC9 one Invoice per Job; AC10 not from a Customer card.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Jobs**, each for `QA Customer A` with one Visit (a Visit is required): `Fix leaking faucet` (TC-01, 02); `Patch drywall` with the standard Estimate, Pending; `Replace door lock` with the standard Estimate, shared and rejected from the link; `Paint fence gate`, then **Cancel job** (TC-03); `Install shelf` (TC-04); `Hang mirror` (TC-05); `Clean gutters` (TC-06).
- **"Meanwhile"** (AC7, AC8) is made with two Safari tabs of the app on the same phone, signed in to the same account: tab 1 has the form open, tab 2 changes the Job.
- **AC7 and AC8 "Reload":** the new Invoice form has no Reload of its own; only **Save** is checked.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.2-01](TC-5.2-01.md) | Add invoice opens a blank "New invoice" form with the Job's Customer and description | AC1, AC2, AC3 | High |
| [TC-5.2-02](TC-5.2-02.md) | Save makes a Pending Invoice with the next number; the Job gets no Add estimate | AC4, AC5, AC9 | High |
| [TC-5.2-03](TC-5.2-03.md) | No Add invoice on a Job whose Estimate is Pending or Rejected, or on a Canceled Job | AC1, AC6 | High |
| [TC-5.2-04](TC-5.2-04.md) | The Job gets an Estimate while the Invoice form is open: Save is refused with a toast | AC7 | Medium |
| [TC-5.2-05](TC-5.2-05.md) | The Job gets an Invoice while the Invoice form is open: Save is refused with a toast | AC7, AC9 | Medium |
| [TC-5.2-06](TC-5.2-06.md) | The Job is deleted while the Invoice form is open: "This job no longer exists." | AC8 | Medium |
| [TC-5.2-07](TC-5.2-07.md) | An Invoice can't be started from a Customer card | AC10 | Low |

## Test run notes

- **Run on 2026-12-16** by QA-1 on staging, iPhone 12 Pro (iOS 27.2.1, Safari): all seven cases Passed; `Fix leaking faucet` got I-0004, `Hang mirror` I-0005. TC-04…06 used two Safari tabs. No bugs against the ACs. Android not run yet.
- **Found on the way:** [BUG-028](../../../bugs/epic-3/3.4-job-screen/BUG-028.md) (#644): "This job no longer exists." (TC-06) also shows a **Back to jobs** link, which repeats "‹ Jobs" of the header; the Customer card's "This customer no longer exists." has none.
