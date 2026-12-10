# TC-4.12-04: Move to Active makes a Canceled Estimate Pending again, with Edit

| Field | Value |
|---|---|
| **ID** | TC-4.12-04 |
| **Title** | Move to Active makes a Canceled Estimate Pending again, with Edit |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Fix fence gate`, canceled in TC-4.12-02 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Fix fence gate`; tap **⋯** › **Move to Active** | The Job is **Active**; the Estimate row shows **Pending** |
| 2 | Tap the Estimate row | The **Pending** label; **Edit** in the header |
| 3 | Tap **Edit** | The form with the saved items and **Delete** |
| 4 | Tap **Cancel** | The form closes; the Estimate is still **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
