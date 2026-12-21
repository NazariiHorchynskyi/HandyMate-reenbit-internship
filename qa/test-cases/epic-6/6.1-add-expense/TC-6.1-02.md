# TC-6.1-02: Save adds the expense at the bottom of the list and changes the Total at once, with no message

| Field | Value |
|---|---|
| **ID** | TC-6.1-02 |
| **Title** | Save adds the expense at the bottom of the list and changes the Total at once, with no message |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC5, AC10 |
| **Priority** | High |
| **Pre-conditions** | Job `Replace thermostat` is open; it has no expenses |
| **Test data** | Expense name `  Copper fittings  ` (two spaces before and after), pasted from the Notes app (on iPhone two typed spaces turn into ". "), Amount `25.50`; then `Fuel`, `15` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add expense**, paste the first name, type the amount, tap **Save** | The sheet closes; no toast or other message; the Expenses card shows "Copper fittings" (no spaces around it) with "$25.50", and **Total** $25.50 |
| 2 | Add `Fuel`, `15` the same way | "Fuel $15.00" is added under "Copper fittings"; **Total** $40.50 |
| 3 | Reload the page | The same two rows in the same order; **Total** $40.50 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
