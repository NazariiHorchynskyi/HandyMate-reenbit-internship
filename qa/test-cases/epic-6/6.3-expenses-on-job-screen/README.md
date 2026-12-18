# Test cases: Story 6.3 Expenses on the Job screen

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: add the numbers.
- AC numbers follow the order of the criteria in `epics.md`: AC1 where the part is; AC2 no expenses; AC3 the rows and Total; AC4 over 3 expenses; AC5 Show all and Show fewer; AC6 20 expenses; AC7 US format.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data).
- **Job `Install ceiling fan`** (Active, with a Visit) for every case; TC-6.3-01 adds the standard Invoice in the Job, so the Invoice part is filled.
- **The empty state is grey text in a white card** like the other parts of the Job screen, vertically centred, as "No estimate yet." and "No invoice yet." (Job screen_Empty sections_2026.12.18.pdf, BA decision, 18 Dec 2026; was: no card, 15 Dec 2026).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.3-01](TC-6.3-01.md) | The Expenses part comes after the Invoice part and before Profit; with no expenses it shows "No expenses yet." and Add expense | AC1, AC2 | High |
| [TC-6.3-02](TC-6.3-02.md) | Each expense is a row with the name, the amount and ›, in the order added; Total is the last row; amounts in US format | AC3, AC7 | High |
| [TC-6.3-03](TC-6.3-03.md) | Over 3 expenses only the 3 newest are shown with "Show all N expenses ⌄"; the Total counts them all | AC4 | High |
| [TC-6.3-04](TC-6.3-04.md) | "Show all" opens the whole list in place; "Show fewer" folds it back | AC5 | Medium |
| [TC-6.3-05](TC-6.3-05.md) | At 20 expenses Add expense disappears; edit and delete still work; after a Delete it is back | AC6 | Medium |
