# TC-6.6-07: The Provider's own actions send no email, and the Customer never gets one

| Field | Value |
|---|---|
| **ID** | TC-6.6-07 |
| **Title** | The Provider's own actions send no email, and the Customer never gets one |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC7, AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Jobs of TC-6.6-01…04; QA Customer A's email is a test mailbox QA can open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice of `Replace smoke detector` (Rejected); tap **Revise**, then **Save**; then **Paid in cash**, **Yes, paid** | The Invoice is Paid; the Job is Completed |
| 2 | Open `Service furnace`; tap **…** › **Cancel job** and confirm; then **…** › **Move to Active** | The Job is Canceled, then Active again |
| 3 | Wait 5 minutes; open the mailbox of Provider A | No new email after the ones of TC-6.6-01…04 |
| 4 | Open the mailbox of QA Customer A | No email from HandyMate about any of these events |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
