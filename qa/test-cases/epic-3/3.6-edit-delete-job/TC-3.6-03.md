# TC-3.6-03: Edit opens with the current values; Save shows the new description and address with no message

| Field | Value |
|---|---|
| **ID** | TC-3.6-03 |
| **Title** | Edit opens with the current values; Save shows the new description and address with no message |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC6, AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Fix bathroom fan` (Customer `QA Customer A`, Address `14 Oak St, Austin, TX 78701`) is open |
| **Test data** | New description `Fix bathroom fan and light`; new Address `16 Oak St, Austin, TX 78701` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Edit** | The sheet "Edit" opens with ✕, **Cancel** and **Save** at the bottom; two fields: **Job description *** with `Fix bathroom fan` and **Address** with `14 Oak St, Austin, TX 78701` |
| 2 | Look for the Customer, the Visits and the Expenses in the sheet | None of them: the Customer can't be changed here |
| 3 | Change the description and the Address to the test data, tap **Save** | The sheet closes; no "Saved" or other message |
| 4 | Look at the Job card and **Customer** | The description `Fix bathroom fan and light`; the address `16 Oak St, Austin, TX 78701`; the Customer is still `QA Customer A`; the Visit is unchanged |
| 5 | Reload the page | The new values stay |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
