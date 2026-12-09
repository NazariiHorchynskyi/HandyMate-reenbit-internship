# Test cases: Story 4.4 Edit and delete a Pending Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #247.
- AC numbers follow the order of the criteria in `epics.md`: AC1 Edit, AC2 Delete on the form, AC3 number, date and link kept, AC4 "Delete this estimate?", AC5 back to the Job, AC6 the deleted link, AC7 no Edit and Delete on answered and Canceled Estimates.
- **Test account and data:** see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).
- **Not tested here:** back to the Estimates list after Delete (AC5, second part): Story 4.13, tested later, separately.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.4-01](TC-4.4-01.md) | Edit opens the saved Estimate with Delete; after Save the number, the created date and the link stay, and the link shows the new version | AC1, AC2, AC3 | High |
| [TC-4.4-02](TC-4.4-02.md) | Delete asks "Delete this estimate?" with Keep estimate first; Delete takes you back to the Job with "No estimate yet.", and the old link shows "This link has expired." | AC4, AC5, AC6 | High |
| [TC-4.4-03](TC-4.4-03.md) | An Approved, a Rejected and a Canceled Estimate have no Edit and no Delete | AC7 | Medium |
