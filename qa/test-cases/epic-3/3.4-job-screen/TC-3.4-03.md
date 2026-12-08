# TC-3.4-03: The Customer part shows the name, the first phone (a tap starts a call), the email and the Job's address

| Field | Value |
|---|---|
| **ID** | TC-3.4-03 |
| **Title** | The Customer part shows the name, the first phone (a tap starts a call), the email and the Job's address |
| **User story** | 3.4 The Job screen · task #232 |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Job `Replace kitchen faucet` from TC-3.4-01 is open |
| **Test data** | Second Job: Customer `QA Customer A`, Address changed to `22 Lake Rd, Austin, TX 78702`, description `Fix bathroom tile`, one Visit tomorrow, 10:00 AM–12:00 PM, `Regrout` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at **Customer** | `QA Customer A` in bold; `(512) 555-0147` (only the first phone, not `(512) 555-0199`); `qa+custa@[domain]`; `14 Oak St, Austin, TX 78701` |
| 2 | Tap the phone number | The phone app opens with `(512) 555-0147` ready to call. Don't call; go back to the browser |
| 3 | Create the second Job with the test data, tap **Save** | The Job screen opens |
| 4 | Look at **Customer** | The address is `22 Lake Rd, Austin, TX 78702` (the Job's address), not the Customer's |
| 5 | Open **Customers** › `QA Customer A` | The Customer card still has only `14 Oak St, Austin, TX 78701` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
