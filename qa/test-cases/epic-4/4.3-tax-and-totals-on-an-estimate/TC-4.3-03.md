# TC-4.3-03: A saved Estimate keeps its tax rate: a change in Settings reaches a Pending Estimate only after Edit and Save, and never an Approved one

| Field | Value |
|---|---|
| **ID** | TC-4.3-03 |
| **Title** | A saved Estimate keeps its tax rate: a change in Settings reaches a Pending Estimate only after Edit and Save, and never an Approved one |
| **User story** | #246 · 4.3 Tax and totals on an Estimate |
| **Covers** | AC9 |
| **Priority** | Medium |
| **Pre-conditions** | Rate 8.25%. Job J1 has a Pending Estimate with Mulch (Taxable); Job J4 has an Approved Estimate with Mulch (approved through its link) |
| **Test data** | New rate 10% |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Set the rate to 10% in Tax & time zone | Saved |
| 2 | Open the Estimate of J1 | Still "Sales tax (8.25%)" and the old totals |
| 3 | **Edit**, **Save** with no changes | Now "Sales tax (10%)" and new totals |
| 4 | Open the Estimate of J4 | Still 8.25% and the old totals |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone (step 3 failed first, Passed on the BUG-021 retest of 2026-12-15); Android not run |
| **Bug ID** | [BUG-021](../../../bugs/epic-4/4.3-tax-and-totals-on-an-estimate/BUG-021.md) (#535) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10, retest 2026-12-15 |

**Note:** put the rate back to 8.25% at the end.

**Run note:** workaround: tap + on Lawn mowing, then **Save**; the Estimate was saved with 10%. J4 kept 8.25%.
