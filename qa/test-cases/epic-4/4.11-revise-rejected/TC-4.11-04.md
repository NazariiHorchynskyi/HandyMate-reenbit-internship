# TC-4.11-04: An open Customer page asks to refresh after Revise; the link then shows the new version with Approve and Reject

| Field | Value |
|---|---|
| **ID** | TC-4.11-04 |
| **Title** | An open Customer page asks to refresh after Revise; the link then shows the new version with Approve and Reject |
| **User story** | 4.11 Revise a Rejected Estimate |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Paint back fence` for `QA Customer A`: the standard Estimate, shared and rejected with `Can you do $150?`; the link is open in a private tab and shows "You rejected this estimate on…" |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the app, open the Estimate of `Paint back fence`; tap **Revise**; tap ✕ on `Copper pipe 1/2"`; tap **Save** | The Estimate is **Pending**, Total $162.38 |
| 2 | Switch to the private tab without reloading it | A banner "This estimate was just updated." and "Refresh the page to see the latest version." with **Refresh** |
| 3 | Tap **Refresh** | The new version: only `AC repair` × 1, Total $162.38; **Reject** and **Approve** at the bottom; no "You rejected…" line |
| 4 | Tap **Approve**, then **Yes, approve** | "✓ You approved this estimate on MM/DD/YYYY."; in the app the Estimate is **Approved** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
