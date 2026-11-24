# TC-2.2-05: Search by a second phone finds the Customer and shows that phone in the row

| Field | Value |
|---|---|
| **ID** | TC-2.2-05 |
| **Title** | Search by a second phone finds the Customer and shows that phone in the row |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "if a second phone matches, the row shows that phone" (FR12; M12 slide 7) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; on **Customers** |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com`; search text `418-99` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Clear the search field and type `418-99` | "1 customer found": Paul Smith |
| 2 | Look at the line under the name | `(555) 418-9999` (the matching second phone), not the first phone `(555) 418-2260` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
