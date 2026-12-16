# Test cases: Story 5.6 Add an invoice from the Invoices list

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #438. Task: 5.6-T1 #528.
- AC numbers follow the order of the criteria in `epics.md` (changed on 16 Dec 2026): AC1 **Add invoice** opens the blank form "New invoice"; AC2 **Choose job** lists only Active Jobs with no Estimate and no Invoice; AC3 the chosen Job fills the For card; AC4 search, no match, changing the Job and the no-Job message as in Story 4.14, with the same texts; AC5 **Save** is active only with a Job and at least one Line item; AC6 the chosen Job is taken meanwhile; AC7 after Save the Invoices list opens with the new Invoice on top, Pending, on the Job, and the Job gets no **Add estimate**.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Jobs**, made in this order, each for `QA Customer A` at `14 Oak St, Austin, TX 78701` unless said otherwise:
  1. `Service furnace`: the standard Estimate, **Pending** (not listed: it has an Estimate);
  2. `Repair porch light`: an Invoice added in the Job with **Add invoice** (Story 5.2), no Estimate (not listed: it has an Invoice);
  3. `Power wash deck`: no Estimate, then **Cancel job** (not listed: Canceled);
  4. `Clean dryer vent`: no Estimate, no Invoice (listed);
  5. `Install smoke detectors` for `QA Customer B` (no phone, no address), Job address left empty: no Estimate, no Invoice (listed).
- **No other Active Job without an Estimate and an Invoice** in the account: give older ones an Estimate or cancel them. Otherwise Choose job shows them too, and the "exactly two cards" and search steps of TC-5.6-02, TC-5.6-04 and TC-5.6-07 don't match.
- **AC5** was changed in `epics.md` on 15 Dec 2026 from "Add estimate becomes inactive" to "No estimate." with no **Add estimate**, as Story 5.2 and as built on staging.
- **No separate Job description:** the Job's title is its description, so AC3 is checked by the Job field and the For card.
- **Not covered:** AC6 (the chosen Job gets a document or is canceled on another device while the form is open) needs a second device at the same moment.
- **Order of Choose job:** Jobs made on one day may come in the wrong order because of [BUG-020](../../../bugs/epic-4/4.14-add-from-list/BUG-020.md) (the same list). If TC-5.6-02 fails only on the order, link BUG-020.
- **Estimates side:** 5.6-T1 also stops offering a Job with an Invoice for a new Estimate (TC-5.6-08). Retest the Blocked TC-4.14-04, TC-4.14-07 and TC-4.14-08 with it.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.6-01](TC-5.6-01.md) | Add invoice opens a blank "New invoice" form with the Job field; Save inactive | AC1 | High |
| [TC-5.6-02](TC-5.6-02.md) | Choose job lists only Active Jobs with no Estimate and no Invoice, newest first | AC2, AC4 | High |
| [TC-5.6-03](TC-5.6-03.md) | A chosen Job fills the For card; Save needs a Job and an item; another Job replaces the Job and keeps the items | AC3, AC4, AC5 | High |
| [TC-5.6-04](TC-5.6-04.md) | Search in Choose job finds by title, Customer or address; no match shows the message | AC4 | Medium |
| [TC-5.6-05](TC-5.6-05.md) | With no Job to choose, Add invoice shows "No jobs without an estimate or an invoice." | AC4 | Medium |
| [TC-5.6-06](TC-5.6-06.md) | Cancel and "‹ Invoices" close at once with no changes and ask "Discard changes?" with a Job chosen | AC4 | Medium |
| [TC-5.6-07](TC-5.6-07.md) | The saved Invoice is Pending, on top of the Invoices list and on the Job; the Job gets no Add estimate | AC7 | High |
| [TC-5.6-08](TC-5.6-08.md) | A Job with an Invoice isn't offered for a new Estimate either | AC2, AC4 | Medium |

## Test run notes

- **Run on 2026-12-15** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-5.6-01…04 and 06…08 Passed. TC-5.6-05 not run yet (needs the Provider C account). No bugs. [Run report](../../../test-runs/epic-5-2026-12-15/README.md).
