# TC-4.12-02: Cancel job makes a Pending Estimate Canceled with no buttons; its link shows "This estimate was canceled."

| Field | Value |
|---|---|
| **ID** | TC-4.12-02 |
| **Title** | Cancel job makes a Pending Estimate Canceled with no buttons; its link shows "This estimate was canceled." |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC2, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Fix fence gate` with its Pending Estimate and the copied link |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Fix fence gate`; tap **⋯** › **Cancel job** | "Cancel this job?" and "Its estimate and invoice will be canceled too." with **Keep job** and **Cancel job** |
| 2 | Tap **Cancel job** | The Job is **Canceled**; the Estimate row shows the **Canceled** label |
| 3 | Tap the Estimate row | The **Canceled** label; no **Edit**, no **Delete**, no **Generate link** or **Copy link**: no buttons at all |
| 4 | Open the link in a private tab | Only "This estimate was canceled.": no items, no buttons |
| 5 | In the app, open More › **Estimates & Invoices** | The `Fix fence gate` card shows **Canceled** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
