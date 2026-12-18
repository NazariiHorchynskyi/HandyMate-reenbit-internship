# TC-6.1-01: Add expense opens the "New expense" sheet with two required fields, their hints, Cancel and Save

| Field | Value |
|---|---|
| **ID** | TC-6.1-01 |
| **Title** | Add expense opens the "New expense" sheet with two required fields, their hints, Cancel and Save |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC1, AC2, AC3, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as Provider A. Job `Replace thermostat` is open; it has no expenses |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Scroll to the Expenses part and tap **Add expense** | A bottom sheet opens over the Job screen: "New expense" on the left, ✕ on the right, no grab bar and a line under the title |
| 2 | Look at the fields | Exactly two: **Expense name \*** with the grey hint "What you paid for, like mulch or fuel." and **Amount \*** with "$" and the grey hint "The amount you paid, including tax."; no date, Visit, photo or category |
| 3 | Look at the bottom of the sheet | **Cancel** and **Save** side by side |
| 4 | Tap **Amount** | The number keypad opens |
| 5 | Tap ✕ | The sheet closes at once, with no question; the Expenses part is unchanged |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
