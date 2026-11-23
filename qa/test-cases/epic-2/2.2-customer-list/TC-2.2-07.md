# TC-2.2-07: An archived Customer isn't in the list or its search

| Field | Value |
|---|---|
| **ID** | TC-2.2-07 |
| **Title** | An archived Customer isn't in the list or its search |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "archived Customers aren't in this list or its search" (FR15; MVP Scope v1.1 Delete or archive a customer) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; on **Customers**, Zoe Adams is active |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com`; search text `Zoe` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Archive Zoe Adams (Story 2.3) and go back to **Customers** | "4 customers", Zoe isn't in the list, **Archived (1)** |
| 2 | Type `Zoe` in the search field | "0 customers found" and "No one called 'Zoe'." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 (step 1: the list without Zoe and **Archived (1)**; step 2 not run) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
