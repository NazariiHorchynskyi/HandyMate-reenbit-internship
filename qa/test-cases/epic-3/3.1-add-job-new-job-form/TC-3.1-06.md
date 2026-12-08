# TC-3.1-06: The Address isn't required, changes only this Job, and takes up to 250 characters

| Field | Value |
|---|---|
| **ID** | TC-3.1-06 |
| **Title** | The Address isn't required, changes only this Job, and takes up to 250 characters |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, choose **Customer A**, Job description `Faucet test`, one Visit added |
| **Test data** | Address `14 Oak St #2, Austin, TX 78701` · a 251-character text |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Clear the Address, tap **Save** | Saved: the Address isn't required. (Then **Add job** again with the same data for the next steps) |
| 2 | Change the Address to `14 Oak St #2, Austin, TX 78701` (with `#`), tap **Save** | Saved; the Job screen shows `14 Oak St #2, Austin, TX 78701` |
| 3 | Open **Customers** › **Customer A** | The Customer's Address is still `14 Oak St, Austin, TX 78701` |
| 4 | **Add job** again, choose **Customer A**, paste the 251-character text into Address, fill the other fields, tap **Save** | Typing isn't cut off; on Save "This is too long. Please shorten it." under Address; nothing is saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** step 2 used `14 Oak St #5, Austin, TX 78701`, so that it differs from Customer A's Address `14 Oak St, Austin, TX 78701`; the Job screen showed it with `#`, and Customer A's card kept its Address.
