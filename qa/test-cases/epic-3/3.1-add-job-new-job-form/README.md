# Test cases: Story 3.1 Add job & New Job form

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #205. Tasks: #211 and #212 the Job model and endpoints, #213 the design, #215 and #216 the Add job button and the New Job form.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the bottom bar, AC2 Add job opens the form, AC3 the form's parts and the Customer row, AC4 the chosen Customer, AC5 the Address follows the Customer, AC6 the Address field, AC7 the Job description, AC8 the Visits part, AC9 Save always active, AC10 the error messages, AC11 a saved Job, AC12 "Discard changes?", AC13 ✕ with no changes, AC14 no signal, AC15 one Customer of one Provider.
- **Test accounts:** `qa+mi1@[domain]` (the account used for BUG-008 and the 2.4 reruns, to save sessions) and, for TC-3.1-12, another existing test account `qa+N@[domain]`. Password `Plumber2026`.
- **Test data:** existing Customers of `qa+mi1@[domain]`, named here by role (no names in the cases): **Customer A** with the Address `14 Oak St, Austin, TX 78701` and a phone; **Customer B** with no Address; **Customer C** with the Address `908 Elm Dr, Austin, TX 78704`; **Customer D** with no phone (for TC-3.1-04; create one if there isn't any).
- **Known before the run:** TC-3.1-05 is expected to fail on the Customer change ([BUG-008](../../../bugs/epic-3/3.1-add-job-new-job-form/BUG-008.md), #346); fixed in PR #363, TC-3.1-05 passed on the rerun on 2026-12-02.
- **Run status (2026-12-02):** all 12 cases passed on the iPhone (iPhone 12 Pro, iOS 27.2.1, Safari); Android not run yet.
- **Not tested here:** up to 5 Visits and Add visit hidden after the fifth (AC8): Story 3.3; the Customer delete guard (AC15): Delete customer isn't built; Home in the bar: Home isn't delivered yet.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.1-01](TC-3.1-01.md) | Add job is a blue pill in the bottom bar and opens the New job form from any screen | AC1, AC2 | High |
| [TC-3.1-02](TC-3.1-02.md) | The New job form has its title, four parts in order, and Save is always active | AC3, AC8, AC9 | High |
| [TC-3.1-03](TC-3.1-03.md) | Save on an empty form shows an error under each required field and saves nothing | AC9, AC10 | High |
| [TC-3.1-04](TC-3.1-04.md) | The chosen Customer shows the name, email and first phone; a tap changes the Customer | AC3, AC4 | High |
| [TC-3.1-05](TC-3.1-05.md) | The Address takes the chosen Customer's first Address, also when the Customer is changed | AC5 | High |
| [TC-3.1-06](TC-3.1-06.md) | The Address isn't required, changes only this Job, and takes up to 250 characters | AC6 | Medium |
| [TC-3.1-07](TC-3.1-07.md) | Job description is one line of up to 100 characters, trimmed, checked on Save | AC7, AC10 | High |
| [TC-3.1-08](TC-3.1-08.md) | A Job is saved as Active with today's date, and the Job screen opens with no message | AC11 | High |
| [TC-3.1-09](TC-3.1-09.md) | Unsaved changes ask "Discard changes?"; Keep editing keeps everything, Discard creates nothing | AC12 | High |
| [TC-3.1-10](TC-3.1-10.md) | Without changes, ✕ closes the form at once | AC13 | Medium |
| [TC-3.1-11](TC-3.1-11.md) | Without a connection, Save keeps what was typed and Try again saves it | AC14 | Medium |
| [TC-3.1-12](TC-3.1-12.md) | Another Provider can't open the Job | AC15 | High |
