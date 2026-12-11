# TC-4.11-02: Cancel after a change asks the unsaved-changes question; the Estimate stays Rejected

| Field | Value |
|---|---|
| **ID** | TC-4.11-02 |
| **Title** | Cancel after a change asks the unsaved-changes question; the Estimate stays Rejected |
| **User story** | 4.11 Revise a Rejected Estimate |
| **Covers** | AC3 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Rejected Estimate of `Paint front door` (TC-4.11-01) is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Revise**; tap − on `Copper pipe 1/2"` | The quantity is 1; Subtotal $162.49, Sales tax (8.25%) $12.38, Total $174.87 |
| 2 | Tap **Cancel** | "Discard changes?" with **Keep editing** and **Discard** |
| 3 | Tap **Keep editing** | The form stays open; the quantity is still 1 |
| 4 | Tap **Cancel**, then **Discard** | The form closes; the Estimate screen shows **Rejected**, the comment and Total $187.36 |
| 5 | Open the link in a private tab | "You rejected this estimate on MM/DD/YYYY."; no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
