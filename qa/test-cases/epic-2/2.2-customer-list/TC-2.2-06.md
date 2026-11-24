# TC-2.2-06: A search with no match offers to add the text as a new Customer with Name filled in

| Field | Value |
|---|---|
| **ID** | TC-2.2-06 |
| **Title** | A search with no match offers to add the text as a new Customer with Name filled in |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "my search matches no one" (EXPERIENCE.md P-09 empty) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; on **Customers** |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com`; search text `Xyz` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Clear the search field and type `Xyz` | "0 customers found", the title "No one called 'Xyz'." and the button **+ Add 'Xyz' as a new customer** |
| 2 | Tap **+ Add 'Xyz' as a new customer** | The **New customer** form opens; Name shows `Xyz` |
| 3 | Tap **Cancel** | The form closes without asking to discard changes; nothing is saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51 |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone, Android) · 2026-11-23 |
