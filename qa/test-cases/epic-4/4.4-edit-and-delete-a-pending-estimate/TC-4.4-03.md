# TC-4.4-03: An Approved, a Rejected and a Canceled Estimate have no Edit and no Delete

| Field | Value |
|---|---|
| **ID** | TC-4.4-03 |
| **Title** | An Approved, a Rejected and a Canceled Estimate have no Edit and no Delete |
| **User story** | #247 · 4.4 Edit and delete a Pending Estimate |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Job J4: Approved Estimate. Job J3: Rejected Estimate (Customer rejected it through the link). Job J6: Canceled Job with an Estimate |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Approved Estimate of J4 | No **Edit** in the header; no **Delete** |
| 2 | Open the Rejected Estimate of J3 | No **Edit**, no **Delete**; **Revise** at the bottom (Story 4.11 is tested later, separately: here write down what you see) |
| 3 | Open the Estimate of the Canceled Job J6 | No **Edit**, no **Delete**, no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** |  |
