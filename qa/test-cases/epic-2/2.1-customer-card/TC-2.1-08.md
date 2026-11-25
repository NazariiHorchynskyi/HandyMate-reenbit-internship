# TC-2.1-08: A Customer is edited from the card; unsaved changes ask before they're dropped

| Field | Value |
|---|---|
| **ID** | TC-2.1-08 |
| **Title** | A Customer is edited from the card; unsaved changes ask before they're dropped |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #117, #118 |
| **Covers** | AC2, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on the card of `José Test` (TC-2.1-01) |
| **Test data** | New email `qa+customer8@[domain]` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Edit** | "Edit customer" opens with the saved values |
| 2 | Change the email, tap **Cancel** | "Discard changes?" with **Discard**; the form stays open |
| 3 | Tap **Discard** | The form closes; the card still shows the old email |
| 4 | Tap **Edit**, change the email, tap **Save** | "Saved."; the card shows the new email |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
