# TC-2.2-02: The list is sorted A–Z by name, ignoring capital letters

| Field | Value |
|---|---|
| **ID** | TC-2.2-02 |
| **Title** | The list is sorted A–Z by name, ignoring capital letters |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "rows are sorted A–Z by name" (FR12) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; the Customers from TC-2.2-01 exist |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the **Customers** tab | "5 customers" (after TC-2.2-07: "4 customers") |
| 2 | Look at the order of the names | alex Turner → Linda Brown → Maria Garcia → Paul Smith → Zoe Adams: the lowercase "alex" is sorted as "A", not at the end |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
