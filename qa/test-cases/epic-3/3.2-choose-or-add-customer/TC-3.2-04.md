# TC-3.2-04: Search finds by part of a name or a phone, from the first character, not by email; clearing shows the full list

| Field | Value |
|---|---|
| **ID** | TC-3.2-04 |
| **Title** | Search finds by part of a name or a phone, from the first character, not by email; clearing shows the full list |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, then the Customer row |
| **Test data** | Part of Customer C's name (first 3 letters) · `824` (part of Customer C's phone) · `example.com` · Customer D (no phone) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type the first letter of Customer C's name | The list is filtered at once, from the first character |
| 2 | Type the next two letters | Customer C is in the list |
| 3 | Clear the field; type `824` | Customer C: found by part of the phone |
| 4 | Clear the field; type the first 3 letters of Customer D's name | Customer D: a Customer without a phone is found by the name |
| 5 | Clear the field; type `example.com` | No one is found: the email isn't searched |
| 6 | Clear the field | The full list is back |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** step 1 with `C` also found Customer A, whose surname has a "c": the search matches part of a word anywhere in the name, as on Customers. Test data used: `C`, `Car`, `824`, `Opr`, `example.com`.
