# TC-4.9-04: The Provider sees the Rejected label, the Customer's comment on top and only Revise

| Field | Value |
|---|---|
| **ID** | TC-4.9-04 |
| **Title** | The Provider sees the Rejected label, the Customer's comment on top and only Revise |
| **User story** | 4.9 Customer rejects the Estimate |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Estimate of `Replace water heater` was rejected in TC-4.9-03 with `Can you do $150?` |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the app, open Jobs › `Replace water heater`; look at the Estimate part | The Estimate row shows the **Rejected** label |
| 2 | Tap the Estimate row | The Estimate screen: "QA asked: “Can you do $150?”" on top; the **Rejected** label; **Revise** at the bottom |
| 3 | Look at the header and the bottom of the screen | No **Edit**, no **Delete**, no **Generate link** or **Copy link**: **Revise** is the only button |
| 4 | Tap **‹ Job**; open More › **Estimates & Invoices**; tap the `Replace water heater` card | The same screen with "‹ Estimates": the comment on top, **Rejected** and **Revise** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
