# TC-2.2-04: Search by part of a name filters the list as you type, from the first character

| Field | Value |
|---|---|
| **ID** | TC-2.2-04 |
| **Title** | Search by part of a name filters the list as you type, from the first character |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "search … matches part of a name … filters as I type"; "search starts from the first character" (FR12; MI19 2.4 §2.2) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; on **Customers** |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com`; search text `L`, then `Lin` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `L` in the search field (no search button) | At once: "3 customers found": alex Turner, Linda Brown, Paul Smith (names containing "l" in any case) |
| 2 | Type `in` (the field shows `Lin`) | "1 customer found": Linda Brown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
