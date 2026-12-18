# TC-6.2-03: Edit expense shows the same errors as New expense

| Field | Value |
|---|---|
| **ID** | TC-6.2-03 |
| **Title** | Edit expense shows the same errors as New expense |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Repair garage door` is open |
| **Test data** | Expense name: `1234567890` written 10 times, then `X` (101 characters) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Fuel`; clear both fields; tap **Save** | Under the fields, in red with a red ⓘ: "Add an expense name." and "Enter an amount more than $0."; red borders; nothing is saved |
| 2 | Paste the 101-character name; type `15`; tap **Save** | "This is too long. Please shorten it." under Expense name; nothing is saved |
| 3 | Tap ✕, then **Discard** | The sheet closes; "Fuel $15.00" is unchanged |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
