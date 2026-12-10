# TC-4.8-03: The Provider sees the Approved label and "Approved on MM/DD/YYYY" with no buttons, from the Job and from the Estimates list

| Field | Value |
|---|---|
| **ID** | TC-4.8-03 |
| **Title** | The Provider sees the Approved label and "Approved on MM/DD/YYYY" with no buttons, from the Job and from the Estimates list |
| **User story** | 4.8 Customer approves the Estimate |
| **Covers** | AC4, AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Estimate of `Fix AC unit` was approved in TC-4.8-02 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the app, open Jobs › `Fix AC unit`; look at the Estimate part | One row: "Estimate E-NNNN", "Created MM/DD/YYYY", $187.36, the **Approved** label and › |
| 2 | Tap the Estimate row | The Estimate screen with "‹ Job" and the title "Estimate E-NNNN"; the **Approved** label on top; an "Approved on MM/DD/YYYY" row under Total, with today's date |
| 3 | Look at the header and the bottom of the screen | No **Edit**; no **Delete**, **Generate link**, **Copy link** or any other button |
| 4 | Tap **‹ Job**; open More › **Estimates & Invoices**; tap the `Fix AC unit` card | The Estimate screen with "‹ Estimates": the same **Approved** label and "Approved on" row; no **Edit** and no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
