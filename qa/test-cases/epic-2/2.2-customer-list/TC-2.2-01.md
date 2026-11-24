# TC-2.2-01: An empty Customers list shows "No customers yet" and New customer

| Field | Value |
|---|---|
| **ID** | TC-2.2-01 |
| **Title** | An empty Customers list shows "No customers yet" and New customer |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "no Customers" (EXPERIENCE.md P-09 empty) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; the account has no Customers |
| **Test data** | Customers created in TC-2.2-01: Linda Brown (`(555) 555-0187`), Paul Smith (`(555) 418-2260`, second phone `(555) 418-9999`), Maria Garcia (no phone, address `51 Pine Ct, Austin, TX 78745`), alex Turner (`(555) 222-3333`, lowercase on purpose), Zoe Adams (`(555) 777-1111`); emails `<name>@example.com` (created at the end, for the next cases) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the **Customers** tab | Search field "Name or phone", "0 customers", **Archived (0)** |
| 2 | Look at the middle of the screen | The customers icon, the title "No customers yet" and the text "Add your first customer." |
| 3 | Look at the bottom of the screen | **New customer** in the sticky bar above the tab bar |
| 4 | Tap **New customer** and create the five Customers from the test data | Each one saves ("Saved.") and its card opens; the list shows "5 customers" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · iPhone 12 Pro, iOS 27.0.1, Safari · Android not run (the account already had Customers) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-23 |
