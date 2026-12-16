# TC-5.10-04: The Provider's Invoice screen shows the comment on top, Rejected and only Revise

| Field | Value |
|---|---|
| **ID** | TC-5.10-04 |
| **Title** | The Provider's Invoice screen shows the comment on top, Rejected and only Revise |
| **User story** | #[ ] · 5.10 Customer rejects the Invoice |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Fix bathroom fan` was rejected in TC-5.10-03 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Fix bathroom fan` › the Invoice row | "QA asked: “Can you do $170?”" on top; the **Rejected** label |
| 2 | Look at the header and the bottom | No **Edit**; only **Revise** at the bottom; no **Paid in cash**, **Generate link** or **Copy link** |
| 3 | Look at the sheet | The same I-NNNN, the standard items and $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: **Reject** on the Customer's Invoice page shows "Coming soon"; Story 5.10 isn't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
