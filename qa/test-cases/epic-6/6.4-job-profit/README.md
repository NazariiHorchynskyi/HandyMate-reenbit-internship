# Test cases: Story 6.4 Job Profit

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: add the numbers.
- AC numbers follow the order of the criteria in `epics.md`: AC1 where the part is; AC2 with an Invoice: the lines, Profit or Loss, "Only you see the profit."; AC3 no Invoice; AC4 no expenses; AC5 changes at once; AC6 a Paid Invoice; AC7 no "Expected"; AC8 the Invoice deleted; AC9 never on the Customer's pages or emails.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data). The Profit uses the Invoice **before tax**: the standard Invoice gives $174.98, never $187.36.
- **Jobs:** `Fix kitchen sink` (Active, nothing yet) for TC-6.4-01 and 07; `Unclog drain` (Active, nothing yet) for TC-6.4-02…05 and 07; `Replace faucet` (Active, nothing yet) for TC-6.4-06; `Repair gate` (the standard Invoice and expenses) for TC-6.4-08; `Fix fence gate` (the standard Invoice, no expenses) for TC-6.4-09.
- **The numbers:** the standard expenses `Copper fittings` $25.50 and `Fuel` $15.00 give $40.50 → Profit $134.48; with `Compressor` $200.00 they give $240.50 → Loss −$65.52.
- TC-6.4-07 also checks Story 6.1 AC14 (no expense on the Customer's pages).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.4-01](TC-6.4-01.md) | With no Invoice the Profit part shows only "The profit shows once this job has an invoice." | AC1, AC3 | High |
| [TC-6.4-02](TC-6.4-02.md) | With an Invoice and no expenses the Profit equals the Invoice before tax, in green, with "Only you see the profit." | AC2, AC4, AC7 | High |
| [TC-6.4-03](TC-6.4-03.md) | Expenses lower the Profit at once; bigger expenses show "Loss" in red with a minus sign | AC2, AC5, AC7 | High |
| [TC-6.4-04](TC-6.4-04.md) | Editing the Invoice or an expense changes the Profit at once | AC5 | Medium |
| [TC-6.4-05](TC-6.4-05.md) | The Profit shows for a Rejected and a Paid Invoice, and still changes with expenses after Paid | AC2, AC6 | Medium |
| [TC-6.4-06](TC-6.4-06.md) | Deleting the Invoice brings back "The profit shows once this job has an invoice." | AC8 | Medium |
| [TC-6.4-07](TC-6.4-07.md) | The Customer's pages never show the expenses or the Profit | AC9 (and Story 6.1 AC14) | Medium |
| [TC-6.4-08](TC-6.4-08.md) | After the Customer pays online the Job is Completed and the Profit stays and still changes with expenses | AC2, AC6 | Medium |
| [TC-6.4-09](TC-6.4-09.md) | When the expenses equal the Invoice before tax the result is "Profit $0.00" in green, not a Loss | AC2, AC7 | Medium |
