# TC-5.6-05: With no Job to choose, Add invoice shows "No jobs without an estimate or an invoice."

| Field | Value |
|---|---|
| **ID** | TC-5.6-05 |
| **Title** | With no Job to choose, Add invoice shows "No jobs without an estimate or an invoice." |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider C (no Jobs); More › **Estimates & Invoices** › **Invoices** is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the tab | "No invoices yet." and "Tap Add invoice to create one." |
| 2 | Tap **Add invoice** | The form doesn't open; a message "No jobs without an estimate or an invoice." and "Create a new job first." with **OK** |
| 3 | Tap **OK** | The message closes; the Invoices tab is as before |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
