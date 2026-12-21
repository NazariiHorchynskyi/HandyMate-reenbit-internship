# TC-6.6-02: A rejected Estimate sends an email with the Customer's comment and the next step

| Field | Value |
|---|---|
| **ID** | TC-6.6-02 |
| **Title** | A rejected Estimate sends an email with the Customer's comment and the next step |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC1, AC4 |
| **Priority** | High |
| **Pre-conditions** | Job `Fix leaking tap`: the standard Estimate E-NNNN, Pending, its link open in a private tab |
| **Test data** | Comment `Can you do $150?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Reject**, type the comment, tap **Send** | The Customer's page says the Estimate was rejected |
| 2 | Open the new email in the mailbox of Provider A | Subject "QA Customer A rejected estimate E-NNNN"; the box has Job `Fix leaking tap`, Customer, Total $187.36, "Rejected MM/DD/YYYY" and the comment "Can you do $150?"; then "Revise the estimate in the job:" and **Open the job in HandyMate**; at the end "Thanks," and "The HandyMate team" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
