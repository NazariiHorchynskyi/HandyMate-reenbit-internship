# TC-4.10-01: Approval sends the Provider "QA Customer A approved estimate E-NNNN" with the Job, total and date, and no button

| Field | Value |
|---|---|
| **ID** | TC-4.10-01 |
| **Title** | Approval sends the Provider "QA Customer A approved estimate E-NNNN" with the Job, total and date, and no button |
| **User story** | 4.10 Email to the Provider when the Customer answers |
| **Covers** | AC1, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Service AC unit` for `QA Customer A` with the standard Estimate, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab. The test inbox is open in the Gmail app |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab, tap **Approve**, then **Yes, approve** | "✓ You approved this estimate on MM/DD/YYYY." |
| 2 | Open the Gmail app; wait up to 1 minute | A new email to Provider A's account email, in the inbox, not in Spam, with the subject "QA Customer A approved estimate E-NNNN" |
| 3 | Open the email | The text has the Job title `Service AC unit`, the total $187.36 and today's date |
| 4 | Look through the whole email | No button |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
