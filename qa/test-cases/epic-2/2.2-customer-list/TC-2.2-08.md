# TC-2.2-08: When the list can't load, a plain message with Try again and Refresh shows, and Try again loads the list

| Field | Value |
|---|---|
| **ID** | TC-2.2-08 |
| **Title** | When the list can't load, a plain message with Try again and Refresh shows, and Try again loads the list |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "the list … fails" (UX-DR37, UX-DR46; M12 slide 7) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; the Customers from TC-2.2-01 exist |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com`; airplane mode |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode, open **Jobs**, then **Customers** | The banner "Couldn't load. Check your signal and try again." with **Try again**; **Refresh** above it; no list. No technical text |
| 2 | Turn off airplane mode and tap **Try again** | The list loads: "4 customers", **Archived (1)** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
