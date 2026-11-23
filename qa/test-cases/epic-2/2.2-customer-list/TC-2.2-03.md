# TC-2.2-03: Each row shows the name, the first phone or the Address (never the email) and a chevron

| Field | Value |
|---|---|
| **ID** | TC-2.2-03 |
| **Title** | Each row shows the name, the first phone or the Address (never the email) and a chevron |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "each row … a meta line (first phone or first Address), and a chevron" (UX-DR10; FR12) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; the Customers from TC-2.2-01 exist |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the **Customers** tab and look at the rows | Each row: the name in bold, a grey line under it, a chevron › on the right |
| 2 | Look at Paul Smith's row | Only the first phone `(555) 418-2260` |
| 3 | Look at Maria Garcia's row (no phone) | The address `51 Pine Ct, Austin, TX 78745` |
| 4 | Look at all rows | No row shows an email |
| 5 | Tap a row | That Customer's card opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
