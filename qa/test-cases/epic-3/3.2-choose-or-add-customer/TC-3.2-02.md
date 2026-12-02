# TC-3.2-02: The list shows only active Customers A–Z, each with the name, email, first phone and ›

| Field | Value |
|---|---|
| **ID** | TC-3.2-02 |
| **Title** | The list shows only active Customers A–Z, each with the name, email, first phone and › |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. **Test Discard Customer** archived first (Customers › Test Discard Customer › Archive). Tap **Add job**, then the Customer row |
| **Test data** | Customers A, B, C, D (see README) · archived `Test Discard Customer` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the order of the list | A–Z by name, the same order as on the **Customers** screen |
| 2 | Look at the row of **Customer A** | The name in bold, the email, the phone `(555) 562-3847`, › on the right |
| 3 | Look at the row of **Customer D** (no phone) | The name and the email, no phone line, › |
| 4 | Look for `Test Discard Customer` | Not in the list: archived Customers aren't shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** four active Customers, A–Z: Customer C, Customer B, Customer A, Customer D; Customer D shows no phone line; `Test Discard Customer` was archived before the run (Customers › the Customer › **Edit** › **Archive customer**) and isn't in the list.
