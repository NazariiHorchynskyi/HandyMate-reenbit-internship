# TC-3.2-12: With all Customers archived, Choose customer has no search and says "All your customers are archived."

| Field | Value |
|---|---|
| **ID** | TC-3.2-12 |
| **Title** | With all Customers archived, Choose customer has no search and says "All your customers are archived." |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0107@[domain]` (after TC-3.2-11). Add one Customer in **Customers** and archive it. Tap **Add job** |
| **Test data** | Name `Test Archived Only`, email `archived@example.com` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the Customer row | No search field; in the center "All your customers are archived."; **New customer** at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run on `qa+0107@[domain]`: `Test Archived Only` (archived@example.com) added from New job › Choose customer › New customer, then archived (Customers › the Customer › **Edit** › **Archive customer**); Customers showed "Archived (1)".
