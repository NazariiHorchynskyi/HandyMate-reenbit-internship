# TC-6.3-02: Each expense is a row with the name, the amount and ›, in the order added; Total is the last row; amounts in US format

| Field | Value |
|---|---|
| **ID** | TC-6.3-02 |
| **Title** | Each expense is a row with the name, the amount and ›, in the order added; Total is the last row; amounts in US format |
| **User story** | #570 · 6.3 Expenses on the Job screen |
| **Covers** | AC3, AC4, AC7 |
| **Priority** | High |
| **Pre-conditions** | Job `Install ceiling fan` with no expenses |
| **Test data** | `Fan kit`, `1240`; `Wire`, `0.5`; `Fuel`, `15` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add the three expenses in this order | One card with rows: "Fan kit $1,240.00 ›", "Wire $0.50 ›", "Fuel $15.00 ›"; names on the left, amounts and › on the right; the last row **Total** $1,255.50 |
| 2 | Look under the card | **Add expense** under the card |
| 3 | Look at the last rows of the card | No "Show all … expenses" row: it shows only with more than 3 expenses |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
