# TC-4.13-07: Another Provider doesn't see Provider A's Estimates in the list or by their address

| Field | Value |
|---|---|
| **ID** | TC-4.13-07 |
| **Title** | Another Provider doesn't see Provider A's Estimates in the list or by their address |
| **User story** | 4.13 Estimates list in Estimates & Invoices |
| **Covers** | AC2; test plan R2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A, in the browser (not the installed app). The `Fix AC unit` Estimate screen is open; its address copied from the address bar |
| **Test data** | Provider B `qa+5@[domain]`, password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Sign out; sign in as Provider B | Home of Provider B |
| 2 | Open More › **Estimates & Invoices** | None of Provider A's Estimates (no `Fix AC unit`, no `QA Customer A`) |
| 3 | Paste the copied address into the address bar and open it | A not-found message; none of Provider A's data is shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
