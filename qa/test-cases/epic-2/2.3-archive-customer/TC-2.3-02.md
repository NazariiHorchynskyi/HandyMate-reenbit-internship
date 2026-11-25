# TC-2.3-02: Archiving with unsaved changes warns that they will be lost

| Field | Value |
|---|---|
| **ID** | TC-2.3-02 |
| **Title** | Archiving with unsaved changes warns that they will be lost |
| **User story** | 2.3 Delete or archive a Customer · task #124 |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`. The Customer `Test Archive Two`, email `qa+arch2@[domain]`, exists and isn't archived |
| **Test data** | New email `qa+arch2new@[domain]` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the card, tap **Edit**, change the email (don't save) | — |
| 2 | Tap **Archive customer** | The dialog also says "Changes you haven't saved will be lost." |
| 3 | Tap **Archive customer** in the dialog | "Test Archive Two archived." |
| 4 | Open **Archived (N)**, open `Test Archive Two` | The card shows the old email `qa+arch2@[domain]` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
