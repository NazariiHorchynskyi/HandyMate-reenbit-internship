# Test cases: Story 4.3 Tax and totals on an Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #246.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the tax line from Settings, AC2 Subtotal, AC3 the tax, AC4 Total and live updates, AC5 no tax line (form: TC-4.3-01; Customer's page: TC-4.3-02), AC6 "Set up tax rate", AC7 Go to Settings and back, AC8 0% with no Taxable items, AC9 the rate fixed on the Estimate.
- **Test account and data:** see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.3-01](TC-4.3-01.md) | Subtotal, tax on Taxable items only (half-up to the cent) and Total are right and update at once; with no Taxable item there is no tax line, on the form and on the Customer's page | AC1, AC2, AC3, AC4, AC5 | High |
| [TC-4.3-02](TC-4.3-02.md) | A Taxable item with the rate not set up or 0%: Save is refused with "Set up tax rate"; Go to Settings returns with everything kept; with no Taxable items 0% saves as usual | AC6, AC7, AC8 | High |
| [TC-4.3-03](TC-4.3-03.md) | A saved Estimate keeps its tax rate: a change in Settings reaches a Pending Estimate only after Edit and Save, and never an Approved one | AC9 | Medium |
