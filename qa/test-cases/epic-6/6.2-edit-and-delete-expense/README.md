# Test cases: Story 6.2 Edit and delete an expense

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: #259. Tasks: 6.2-T1 #583 (the edit and delete endpoints), 6.2-T2 #584 (the Edit expense sheet with Delete).
- AC numbers follow the order of the criteria in `epics.md`: AC1 a row opens Edit expense; AC2 the same rules and errors as New expense; AC3 Save; AC4 "Discard changes?"; AC5 the Delete pop-up; AC6 Keep expense; AC7 Delete; AC8 any Job status; AC9 a deleted Job takes its expenses.
- **Test data, accounts and the Customer side:** see [Epic 6 test data](../README.md#test-data).
- **Jobs:** `Repair garage door` (Active) with `Door spring` $45.00 and `Fuel` $15.00, **Total** $60.00, for TC-6.2-01…06 and 09; `Clean AC filters` (Completed, `Filters` $30.00) and `Check water heater` (Canceled, `Fuel` $15.00) from [TC-6.1-08](../6.1-add-expense/TC-6.1-08.md) for TC-6.2-07; `Paint fence` (Active, no Estimate, no Invoice) with `Paint` $60.00 for TC-6.2-08.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-6.2-01](TC-6.2-01.md) | A tap on an expense row opens "Edit expense" with the saved values, no hints, and Delete | AC1 | High |
| [TC-6.2-02](TC-6.2-02.md) | Save changes the row and the Total at once, with no message | AC3 | High |
| [TC-6.2-03](TC-6.2-03.md) | Edit expense shows the same errors as New expense | AC2 | Medium |
| [TC-6.2-04](TC-6.2-04.md) | Cancel after a change asks "Discard changes?"; with no change the sheet just closes | AC4 | Medium |
| [TC-6.2-05](TC-6.2-05.md) | Delete asks "Delete this expense?"; Keep expense keeps the sheet open and changes nothing | AC5, AC6 | High |
| [TC-6.2-06](TC-6.2-06.md) | Delete removes the expense and changes the Total; deleting the last one brings back "No expenses yet." | AC7 | High |
| [TC-6.2-07](TC-6.2-07.md) | Expenses of a Completed and a Canceled Job can be edited and deleted | AC8 | Medium |
| [TC-6.2-08](TC-6.2-08.md) | Deleting a Job deletes its expenses with it | AC9 | Low |
| [TC-6.2-09](TC-6.2-09.md) | Save in Edit expense with no signal shows the red banner with Try again and keeps the change | AC2, AC3 | Low |
