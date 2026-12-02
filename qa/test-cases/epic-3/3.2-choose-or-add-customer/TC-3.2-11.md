# TC-3.2-11: With no Customers, Choose customer has no search and says "No customers yet."

| Field | Value |
|---|---|
| **ID** | TC-3.2-11 |
| **Title** | With no Customers, Choose customer has no search and says "No customers yet." |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as a test account with no Customers, for example `qa+0107@[domain]`. Tap **Add job** |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the Customer row | No search field; in the center "No customers yet." and under it "Add your first customer."; **New customer** at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run on `qa+0107@[domain]` before it had any Customers.
