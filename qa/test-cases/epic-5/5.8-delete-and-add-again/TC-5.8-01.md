# TC-5.8-01: Delete isn't on the Invoice screen; it is in the form of a Pending Invoice

| Field | Value |
|---|---|
| **ID** | TC-5.8-01 |
| **Title** | Delete isn't on the Invoice screen; it is in the form of a Pending Invoice |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix ceiling leak` with the standard Invoice, saved as **Pending**; **Generate link** tapped and the link copied |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Fix ceiling leak` › the Invoice row | The Invoice screen with **Pending**; **Edit** in the header; no **Delete** on the screen |
| 2 | Tap **Edit**; scroll to the totals | **Delete**, full width with a red outline, under the totals |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
