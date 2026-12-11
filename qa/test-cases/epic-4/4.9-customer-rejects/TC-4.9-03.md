# TC-4.9-03: Send makes the Estimate Rejected; the page shows "You rejected this estimate on…" and no buttons

| Field | Value |
|---|---|
| **ID** | TC-4.9-03 |
| **Title** | Send makes the Estimate Rejected; the page shows "You rejected this estimate on…" and no buttons |
| **User story** | 4.9 Customer rejects the Estimate |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Replace water heater` of TC-4.9-01: Estimate Pending, the link is open in a private tab |
| **Test data** | Comment `Can you do $150?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Reject**, type the comment, tap **Send** | The sheet closes; the page shows "You rejected this estimate on MM/DD/YYYY." with today's date; **Approve** and **Reject** are gone |
| 2 | Close the private tab; open a new private tab and paste the link | The same line "You rejected this estimate on MM/DD/YYYY."; no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
