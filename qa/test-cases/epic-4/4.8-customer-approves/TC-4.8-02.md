# TC-4.8-02: Yes, approve makes the Estimate Approved; the page shows "✓ You approved this estimate on…" and no buttons

| Field | Value |
|---|---|
| **ID** | TC-4.8-02 |
| **Title** | Yes, approve makes the Estimate Approved; the page shows "✓ You approved this estimate on…" and no buttons |
| **User story** | 4.8 Customer approves the Estimate |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Fix AC unit` of TC-4.8-01: Estimate Pending, the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Approve**, then **Yes, approve** | The pop-up closes; the page shows "✓ You approved this estimate on MM/DD/YYYY." with today's date; **Approve** and **Reject** are gone |
| 2 | Close the private tab; open a new private tab and paste the link | The same line "✓ You approved this estimate on MM/DD/YYYY."; no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
