# TC-6.2-01: A tap on an expense row opens "Edit expense" with the saved values, no hints, and Delete

| Field | Value |
|---|---|
| **ID** | TC-6.2-01 |
| **Title** | A tap on an expense row opens "Edit expense" with the saved values, no hints, and Delete |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as Provider A. Job `Repair garage door` is open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the row "Door spring $45.00 ›" | The "Edit expense" sheet opens: Expense name `Door spring`, Amount $45.00; no grey hints; **Delete** under the fields, full width, with a red outline; **Cancel** and **Save** at the bottom |
| 2 | Tap ✕ | The sheet closes at once; nothing changes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
