# TC-4.10-02: Rejection sends the Provider "QA Customer A rejected estimate E-NNNN" with the Job, total, date and the comment

| Field | Value |
|---|---|
| **ID** | TC-4.10-02 |
| **Title** | Rejection sends the Provider "QA Customer A rejected estimate E-NNNN" with the Job, total, date and the comment |
| **User story** | 4.10 Email to the Provider when the Customer answers |
| **Covers** | AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Repair garage door` for `QA Customer A` with the standard Estimate, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab. The test inbox is open in the Gmail app |
| **Test data** | Comment `Please use a quieter opener.` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab, tap **Reject**, type the comment, tap **Send** | "You rejected this estimate on MM/DD/YYYY." |
| 2 | Open the Gmail app; wait up to 1 minute | A new email in the inbox, not in Spam, with the subject "QA Customer A rejected estimate E-NNNN" |
| 3 | Open the email | The text has the Job title `Repair garage door`, the total $187.36, today's date and the comment `Please use a quieter opener.` |
| 4 | Look through the whole email | No button |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
