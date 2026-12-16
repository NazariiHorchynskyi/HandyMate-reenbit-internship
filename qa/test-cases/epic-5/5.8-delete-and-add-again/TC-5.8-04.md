# TC-5.8-04: Delete from the Invoices list returns to the list without the Invoice

| Field | Value |
|---|---|
| **ID** | TC-5.8-04 |
| **Title** | Delete from the Invoices list returns to the list without the Invoice |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Hang shelves` with a Pending Invoice added from the Invoices list |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open More › **Estimates & Invoices** › **Invoices**; note the count line; tap the `Hang shelves` card | The Invoice screen with "‹ Invoices" |
| 2 | Tap **Edit**, **Delete**, then **Delete** in the pop-up | The Invoices tab; no `Hang shelves` card; the count is one less |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
