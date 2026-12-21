# TC-6.1-06: Amount shows "$" and takes up to $999,999.99 with 2 decimals; a letter, a minus, a third decimal or a bigger value can't be typed

| Field | Value |
|---|---|
| **ID** | TC-6.1-06 |
| **Title** | Amount shows "$" and takes up to $999,999.99 with 2 decimals; a letter, a minus, a third decimal or a bigger value can't be typed |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Fix porch light` is open; the New expense sheet is open |
| **Test data** | Expense name `Generator`; Amount values as in the steps |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Amount** | The field shows "$"; the number keypad opens |
| 2 | Try to type `-5`; then paste `12a` | The minus doesn't appear; the pasted `12a` isn't taken at all, the field stays as it was; no message |
| 3 | Clear the field; type `12.345` | Only `12.34` is in the field; no message |
| 4 | Clear the field; type `1000000` | The seventh digit before the decimal point doesn't appear; no message |
| 5 | Clear the field; type `999999.99` and the name; tap **Save** | "Generator $999,999.99" is added; **Total** in US format with commas |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
