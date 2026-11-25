# TC-2.3-03: Archived customers have their own screen with search

| Field | Value |
|---|---|
| **ID** | TC-2.3-03 |
| **Title** | Archived customers have their own screen with search |
| **User story** | 2.3 Delete or archive a Customer · task #124, #137 |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`. `Test Archive One` is archived (TC-2.3-01) |
| **Test data** | Searches `Archive One`, `5550161`, `zzz` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On **Customers**, tap **Archived (N)** | The archived customers screen with **Search archived customers** ("Name or phone"), the archived Customers with **Restore** on each row, and "Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again." |
| 2 | Search for `Archive One` | Only `Test Archive One` |
| 3 | Search for `5550161` | `Test Archive One` |
| 4 | Search for `zzz` | "No archived customer called 'zzz'." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
