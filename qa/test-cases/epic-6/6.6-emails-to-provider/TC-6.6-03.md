# TC-6.6-03: A rejected Invoice sends an email with the Customer's comment

| Field | Value |
|---|---|
| **ID** | TC-6.6-03 |
| **Title** | A rejected Invoice sends an email with the Customer's comment |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC1, AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Replace smoke detector`: the standard Invoice I-NNNN, Pending, its link open in a private tab |
| **Test data** | Comment `Can you do $170?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Reject**, type the comment, tap **Send** | The Customer's page says the Invoice was rejected |
| 2 | Open the new email in the mailbox of Provider A | Subject "QA Customer A rejected invoice I-NNNN"; the box has Job `Replace smoke detector`, Customer, Total $187.36, "Rejected MM/DD/YYYY" and the comment "Can you do $170?"; then "Revise the invoice in the job:" and **Open the job in HandyMate**; at the end "Thanks," and "The HandyMate team" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
