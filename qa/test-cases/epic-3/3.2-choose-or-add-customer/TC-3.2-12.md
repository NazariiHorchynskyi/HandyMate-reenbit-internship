# TC-3.2-12: With all Customers archived, Choose customer has no search and says "All your customers are archived."

| Field | Value |
|---|---|
| **ID** | TC-3.2-12 |
| **Title** | With all Customers archived, Choose customer has no search and says "All your customers are archived." |
| **User story** | #[ ] · 3.2 Choose or add a Customer for a Job |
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
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
