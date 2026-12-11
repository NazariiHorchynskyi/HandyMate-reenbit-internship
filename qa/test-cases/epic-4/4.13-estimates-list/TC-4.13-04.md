# TC-4.13-04: A tap on a card opens the Estimate screen with "‹ Estimates" and the same actions as from the Job

| Field | Value |
|---|---|
| **ID** | TC-4.13-04 |
| **Title** | A tap on a card opens the Estimate screen with "‹ Estimates" and the same actions as from the Job |
| **User story** | 4.13 Estimates list in Estimates & Invoices |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The **Estimates** tab is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the `Seal driveway cracks` card | The Estimate screen with "‹ Estimates", the title "Estimate E-NNNN", **Pending**, **Edit** and **Generate link** |
| 2 | Tap **Generate link** | "The link works until MM/DD/YYYY." (today + 7 days) and **Copy link** |
| 3 | Tap **‹ Estimates** | The Estimates list opens |
| 4 | Tap the `Paint front door` card (Rejected in TC-4.11-05) | The Customer's comment on top, **Rejected** and **Revise**, as from the Job |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
