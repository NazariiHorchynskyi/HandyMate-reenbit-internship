# Test cases: Story 4.5 One Estimate per Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #248.
- AC numbers follow the order of the criteria in `epics.md`: AC1 no Estimate, AC2 the row, AC3 the row opens the Estimate, AC4 no Add estimate with an Invoice, AC5 after Delete.
- **Test account and data:** see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).
- **Not tested here:** AC4 (a Job with an Invoice has no **Add estimate**): Invoices (Epic 5) aren't built yet. AC5 is also checked in TC-4.4-02.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.5-01](TC-4.5-01.md) | The Estimate part of the Job: "No estimate yet." and Add estimate, then one row with the number, date, total, status and ›, which opens the Estimate with "‹ Job" | AC1, AC2, AC3, AC5 | High |
