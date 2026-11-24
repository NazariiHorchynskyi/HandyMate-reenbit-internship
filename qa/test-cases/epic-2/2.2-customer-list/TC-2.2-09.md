# TC-2.2-09: While the list loads, skeleton rows show

| Field | Value |
|---|---|
| **ID** | TC-2.2-09 |
| **Title** | While the list loads, skeleton rows show |
| **User story** | Story 2.2 Customer list and search · tasks #120 (endpoint), #121 (Customers tab, list and search) |
| **Covers** | AC "the list is loading" (Story 1.7 skeleton rule; UX-DR37) |
| **Priority** | Low |
| **Pre-conditions** | Signed in as `qa+0136@[domain]` (password `Plumber2026`), email confirmed; the Customers from TC-2.2-01 exist |
| **Test data** | A slow connection (for example the browser's network throttling on a computer) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Customers** on a slow connection | Grey skeleton rows show until the list arrives |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; web updated during the run, after PR #198) · Not run: on a normal phone connection the list loads too fast to see the skeleton |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | — |
