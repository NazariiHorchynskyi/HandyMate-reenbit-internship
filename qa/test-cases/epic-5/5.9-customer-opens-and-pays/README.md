# Test cases: Story 5.9 Customer opens the Invoice link and pays

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: add the number. Tasks: 5.9-T1 (server), 5.9-T2 #554 (the Customer's Invoice page and the Payment page).
- AC numbers follow the order of the criteria in `epics.md`: AC1 no sign-in; AC2 the page top to bottom; AC3 badges and tax labels; AC4 **Reject** and **Pay**; AC5 the Payment page and Paid; AC6 the Provider's side after payment; AC7 the link states; AC8 the "just updated" banner; AC9 "Couldn't load.".
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Jobs**, each for `QA Customer A` with the standard Invoice added in the Job (**Add invoice**), **Generate link** tapped and the link copied:
  - `Replace kitchen faucet` (TC-5.9-01 … TC-5.9-05);
  - `Install TV mount` (TC-5.9-06);
  - `Seal bathtub`, with **Generate link** tapped at least 7 days before the run (TC-5.9-07);
  - `Fix garage opener` (TC-5.9-08, TC-5.9-09).
- **Pay $187.43** in the story is an example; with the standard items the button reads **Pay $187.36**.
- **The Payment page texts** ("Payment", "Amount to pay", "This is a test payment. No real money is charged.") come from the 5.9-T2 design note: the story leaves them open (Story 8.2, OQ-62).
- **Not built in 5.9:** the Provider's Paid label and "Paid MM/DD/YYYY" row come with 5.10-T2 (#556), the email with 5.10/5.11-T1 (#555). Until they are on staging, TC-5.9-05 is Blocked.
- **Rejected link:** checked in [5.10](../5.10-customer-rejects/README.md). **After Revise:** in [5.11](../5.11-revise-rejected/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.9-01](TC-5.9-01.md) | The link opens the Invoice with no sign-in: company, number, Job, For card, items, totals, Reject and Pay | AC1, AC2, AC4 | High |
| [TC-5.9-02](TC-5.9-02.md) | S and M badges and the Taxable and Not taxable labels have the right colours | AC3 | Low |
| [TC-5.9-03](TC-5.9-03.md) | Pay opens the Payment page; Cancel returns to the Invoice and changes nothing | AC5 | High |
| [TC-5.9-04](TC-5.9-04.md) | Pay makes the Invoice Paid; the page shows "✓ Paid MM/DD/YYYY." with no buttons, also later | AC5, AC7 | High |
| [TC-5.9-05](TC-5.9-05.md) | After payment the Provider sees Paid and "Paid MM/DD/YYYY" with no buttons; the Job is Completed; an email comes | AC6 | High |
| [TC-5.9-06](TC-5.9-06.md) | Canceled Job: "This invoice was canceled."; back to Active: expired until Generate link, then the same link works | AC7 | High |
| [TC-5.9-07](TC-5.9-07.md) | A Pending link stops after 7 days; Generate link makes the same link work again | AC7 | Low |
| [TC-5.9-08](TC-5.9-08.md) | An open page shows "This invoice was just updated." after the Provider saves; Refresh shows the new version | AC8 | High |
| [TC-5.9-09](TC-5.9-09.md) | With no signal the page shows "Couldn't load." and Try again | AC9 | Medium |

## Test run notes

- **Run on 2026-12-15** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-5.9-01…04, 06 and 08 Passed; TC-5.9-05 Blocked (no "Paid MM/DD/YYYY" row yet, 5.10-T2). Not run yet: TC-5.9-07 (needs a link 7 days old) and TC-5.9-09 (Airplane mode). No bugs. [Run report](../../../test-runs/epic-5-2026-12-15/README.md).
