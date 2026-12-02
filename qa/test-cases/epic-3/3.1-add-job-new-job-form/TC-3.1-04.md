# TC-3.1-04: The chosen Customer shows the name, email and first phone; a tap changes the Customer

| Field | Value |
|---|---|
| **ID** | TC-3.1-04 |
| **Title** | The chosen Customer shows the name, email and first phone; a tap changes the Customer |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC3, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | **Customer A** (has an email and a phone) · **Customer D** (has an email, no phone) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the Customer row | The Choose customer screen opens |
| 2 | Choose **Customer A** | The form comes back. The Customer row shows the name in bold, the email in grey and the first phone (only the first, if there are several) |
| 3 | Tap the Customer row, choose **Customer D** | The row shows the name and the email; no phone line |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-01 |

**Note:** "only the first of several phones" was not checked: Customer A has one phone.
