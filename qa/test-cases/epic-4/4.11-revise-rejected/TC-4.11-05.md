# TC-4.11-05: After a second rejection only the latest comment is shown, on the Estimate screen and in Revise

| Field | Value |
|---|---|
| **ID** | TC-4.11-05 |
| **Title** | After a second rejection only the latest comment is shown, on the Estimate screen and in Revise |
| **User story** | 4.11 Revise a Rejected Estimate |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Estimate of `Paint front door` was revised in TC-4.11-03 and is Pending |
| **Test data** | Second comment `Can you start on Monday?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the link in a private tab; tap **Reject**, type the second comment, tap **Send** | "You rejected this estimate on MM/DD/YYYY." |
| 2 | In the app, open the Estimate of `Paint front door` | **Rejected**; on top "QA asked: “Can you start on Monday?”"; `Can you do $150?` isn't shown |
| 3 | Tap **Revise** | Only "QA asked: “Can you start on Monday?”" is pinned on top |
| 4 | Tap **Cancel** | The form closes; the Estimate stays **Rejected** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
