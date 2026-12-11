# TC-4.14-03: A job card shows the title, Customer, address and next Visit; with no address, the address line isn't shown

| Field | Value |
|---|---|
| **ID** | TC-4.14-03 |
| **Title** | A job card shows the title, Customer, address and next Visit; with no address, the address line isn't shown |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. **Choose job** is open from **Add estimate** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the `Trim hedges` card | `Trim hedges` in bold; `QA Customer A`; `14 Oak St, Austin, TX 78701`; "Next visit MM/DD/YYYY · Estimate visit" with the date of its Visit |
| 2 | Look at the `Mow the lawn` card | `Mow the lawn` in bold; `QA Customer B`; no address line; "Next visit MM/DD/YYYY · <purpose>" with the date of its Visit |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
