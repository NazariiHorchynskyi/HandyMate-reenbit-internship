# TC-6.6-01: An approved Estimate sends one email with the subject, the box, the link and no footer line

| Field | Value |
|---|---|
| **ID** | TC-6.6-01 |
| **Title** | An approved Estimate sends one email with the subject, the box, the link and no footer line |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC1, AC2, AC3, AC4, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as Provider A. Job `Service furnace`: the standard Estimate E-NNNN, Pending, its link open in a private tab |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Approve**, then **Yes, approve** in the pop-up | The Customer's page says the Estimate was approved |
| 2 | Open the mailbox of Provider A | One new email from "HandyMate", to the account email, subject "QA Customer A approved estimate E-NNNN" |
| 3 | Open the email | "Hello,"; "QA Customer A approved estimate E-NNNN. The invoice is ready in the app."; a box with Job `Service furnace`, Customer `QA Customer A`, Total $187.36 and "Approved MM/DD/YYYY" with today's date; a line with the next step and under it **Open the job in HandyMate**; "Thanks," and "The HandyMate team" |
| 4 | Look at the end of the email and at the link | No line "You get this email because …"; **Open the job in HandyMate** is plain text styled as a link, not a button, and it is the only link in the email |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
