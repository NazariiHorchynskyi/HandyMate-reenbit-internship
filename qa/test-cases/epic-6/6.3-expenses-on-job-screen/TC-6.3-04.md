# TC-6.3-04: "Show all" opens the whole list in place; "Show fewer" folds it back

| Field | Value |
|---|---|
| **ID** | TC-6.3-04 |
| **Title** | "Show all" opens the whole list in place; "Show fewer" folds it back |
| **User story** | #570 · 6.3 Expenses on the Job screen |
| **Covers** | AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Install ceiling fan` with 4 expenses (TC-6.3-03) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap "Show all 4 expenses ⌄" | All 4 rows open on the Job screen in the order added, "Fan kit" first; the row now reads "Show fewer ⌃"; **Total** unchanged |
| 2 | Tap "Show fewer ⌃" | Back to the 3 newest rows and "Show all 4 expenses ⌄" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
