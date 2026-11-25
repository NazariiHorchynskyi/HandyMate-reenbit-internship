# TC-2.3-04: Restore from the archived list brings the Customer back to the list and search

| Field | Value |
|---|---|
| **ID** | TC-2.3-04 |
| **Title** | Restore from the archived list brings the Customer back to the list and search |
| **User story** | 2.3 Delete or archive a Customer · task #123, #124 |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on the archived customers screen. `Test Archive One` is archived. Note the number in **Archived (N)** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Restore** on `Test Archive One` | "Test Archive One restored."; the row leaves the archived list |
| 2 | Go back to **Customers** | `Test Archive One` is in the list again; **Archived (N)** has dropped by 1 |
| 3 | Search for `Test Archive One` | It is found |
| 4 | Open its card | **Edit** is in the header; no "This customer is archived." banner |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
