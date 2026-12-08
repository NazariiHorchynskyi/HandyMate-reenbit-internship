# TC-3.6-06: Edit: the Address isn't required and changes only this Job

| Field | Value |
|---|---|
| **ID** | TC-3.6-06 |
| **Title** | Edit: the Address isn't required and changes only this Job |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. Two Active Jobs of `QA Customer A` with the Address `14 Oak St, Austin, TX 78701`: `Replace kitchen faucet` (open) and `Fix bathroom tile` (TC-3.4-01, TC-3.4-03) |
| **Test data** | Address: empty; then 251 characters (any text) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Edit**; paste 251 characters in **Address**; tap **Save** | The sheet stays open; "This is too long. Please shorten it." under the Address |
| 2 | Clear the Address; tap **Save** | The sheet closes; **Customer** shows no address line |
| 3 | Open `Fix bathroom tile` | Its address is as before |
| 4 | Open **Customers** › `QA Customer A` | The Customer card still has `14 Oak St, Austin, TX 78701` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
