# Test cases: Story 6.5 Profit of a canceled Job and after Move to Active

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: add the numbers.
- AC numbers follow the order of the criteria in `epics.md`: AC1 a Canceled Job; AC2 its expenses; AC3 Move to Active; AC4 the Invoice deleted after it; AC5 a new Invoice from the approved Estimate.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data).
- **Job `Replace water valve`** (Active): the standard Estimate shared and approved by the Customer, so its Invoice I-NNNN was made (Story 5.1); expenses `Valve` $35.00 and `Fuel` $15.00, $50.00 → Profit $124.98. The cases go in order on this one Job. TC-6.5-05 uses its own Job `Paint shed` (Active, nothing yet).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.5-01](TC-6.5-01.md) | A Canceled Job shows only "Profit isn't counted for a canceled job." | AC1 | High |
| [TC-6.5-02](TC-6.5-02.md) | The expenses of a Canceled Job can still be added, edited and deleted; the Profit line stays | AC2 | Medium |
| [TC-6.5-03](TC-6.5-03.md) | Move to Active brings back the Pending documents and the Profit with all the expenses | AC3 | High |
| [TC-6.5-04](TC-6.5-04.md) | After the Invoice is deleted the Profit waits; the new Invoice from the approved Estimate brings it back | AC4, AC5 | Medium |
| [TC-6.5-05](TC-6.5-05.md) | A Canceled Job with no Invoice shows "Profit isn't counted for a canceled job.", not the no-invoice hint | AC1 | Medium |
