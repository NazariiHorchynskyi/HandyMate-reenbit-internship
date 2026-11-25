# TC-2.3-06: The empty lists say why they are empty

| Field | Value |
|---|---|
| **ID** | TC-2.3-06 |
| **Title** | The empty lists say why they are empty |
| **User story** | 2.3 Delete or archive a Customer · task #124, #137 |
| **Covers** | AC4, AC5 |
| **Priority** | Low |
| **Pre-conditions** | Signed in with a new account `qa+cu1@[domain]` that has one Customer, `Test Only One` |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Archive `Test Only One` | The Customers list says "All your customers are archived."; **Archived (1)** |
| 2 | Tap **Archived (1)**, tap **Restore** on `Test Only One` | "Test Only One restored."; the archived screen says "No archived customers." and "When you archive a customer, they show up here. You can restore them anytime." |
| 3 | Go back to **Customers** | `Test Only One` is in the list; **Archived (0)** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
