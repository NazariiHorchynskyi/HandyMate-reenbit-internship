# TC-4.12-07: A Job that becomes Completed keeps its Estimate Approved

| Field | Value |
|---|---|
| **ID** | TC-4.12-07 |
| **Title** | A Job that becomes Completed keeps its Estimate Approved |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Replace door lock`: Estimate approved, Pending Invoice. Stories 5.1 and 8.9 are on staging |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Replace door lock` › the Invoice row; mark it paid in cash (Story 8.9) | The Invoice is **Paid**; the Job is **Completed** |
| 2 | Look at the Estimate row on the Job | Still **Approved** |
| 3 | Tap the Estimate row | The **Approved** label and the "Approved on MM/DD/YYYY" row; no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: the Invoice screen is blank, so the Invoice can't be paid or marked paid in cash |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
