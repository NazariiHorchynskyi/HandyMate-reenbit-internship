# TC-6.3-03: Over 3 expenses only the 3 newest are shown with "Show all N expenses ⌄"; the Total counts them all

| Field | Value |
|---|---|
| **ID** | TC-6.3-03 |
| **Title** | Over 3 expenses only the 3 newest are shown with "Show all N expenses ⌄"; the Total counts them all |
| **User story** | #570 · 6.3 Expenses on the Job screen |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Job `Install ceiling fan` with `Fan kit`, `Wire` and `Fuel` (TC-6.3-02) |
| **Test data** | `Screws`, `4` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add `Screws`, `4` | Shown: "Wire", "Fuel", "Screws" (the 3 newest, the newest at the bottom), then "Show all 4 expenses ⌄"; **Total** $1,259.50, counting "Fan kit" too |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
