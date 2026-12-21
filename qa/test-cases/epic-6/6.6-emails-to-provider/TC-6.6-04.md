# TC-6.6-04: An Invoice paid through the link sends an email that the Job is Completed

| Field | Value |
|---|---|
| **ID** | TC-6.6-04 |
| **Title** | An Invoice paid through the link sends an email that the Job is Completed |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC1, AC4 |
| **Priority** | High |
| **Pre-conditions** | Job `Install water filter`: the standard Invoice I-NNNN, Pending, its link open in a private tab |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Pay $187.36**, then **Pay** | The Customer's page shows the Invoice as paid |
| 2 | Open the new email in the mailbox of Provider A | Subject "QA Customer A paid invoice I-NNNN"; "QA Customer A paid invoice I-NNNN. The job is now Completed."; the box has Job `Install water filter`, Customer, Total $187.36 and "Paid MM/DD/YYYY"; then "See the job and its profit:" and **Open the job in HandyMate**; at the end "Thanks," and "The HandyMate team" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
