# TC-4.12-03: Cancel job makes an Approved and a Rejected Estimate Canceled; the Invoice is canceled too

| Field | Value |
|---|---|
| **ID** | TC-4.12-03 |
| **Title** | Cancel job makes an Approved and a Rejected Estimate Canceled; the Invoice is canceled too |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC2, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs `Clean gutters` (Approved, with its Pending Invoice) and `Install ceiling fan` (Rejected) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Clean gutters`; tap **⋯** › **Cancel job** › **Cancel job** | The Job is **Canceled**; the Estimate row shows **Canceled**; the Invoice row shows **Canceled** |
| 2 | Tap the Estimate row | The **Canceled** label; no buttons |
| 3 | Open the Estimate link of `Clean gutters` in a private tab | Only "This estimate was canceled." |
| 4 | In the app, open `Install ceiling fan`; tap **⋯** › **Cancel job** › **Cancel job**; tap the Estimate row | The **Canceled** label; no **Revise** and no other buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
