# TC-6.3-05: At 20 expenses Add expense disappears; edit and delete still work; after a Delete it is back

| Field | Value |
|---|---|
| **ID** | TC-6.3-05 |
| **Title** | At 20 expenses Add expense disappears; edit and delete still work; after a Delete it is back |
| **User story** | #570 · 6.3 Expenses on the Job screen |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Install ceiling fan` with 4 expenses (TC-6.3-03) |
| **Test data** | 16 more expenses `Item 5` … `Item 20`, `1` each |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add expenses until there are 20 | After the 20th **Save**, **Add expense** is gone, with no message; "Show all 20 expenses ⌄" |
| 2 | Tap "Show all 20 expenses ⌄"; open `Item 20`; change the amount to `2`; tap **Save** | "Item 20 $2.00"; the Total grows by $1.00 |
| 3 | Open `Item 20`; tap **Delete**, then **Delete** | 19 expenses; **Add expense** is back under the card |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
