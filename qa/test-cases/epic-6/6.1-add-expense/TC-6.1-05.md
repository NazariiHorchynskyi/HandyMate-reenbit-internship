# TC-6.1-05: A name with a line break shows "Keep the expense name on one line." and isn't saved on two lines

| Field | Value |
|---|---|
| **ID** | TC-6.1-05 |
| **Title** | A name with a line break shows "Keep the expense name on one line." and isn't saved on two lines |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC8 |
| **Priority** | Low |
| **Pre-conditions** | Job `Fix porch light` is open; the New expense sheet is open |
| **Test data** | Two lines `Fuel` and `Parking`, typed in the Notes app; Amount `5` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the Notes app copy the two lines; paste them into Expense name; type the amount | The text is in the field |
| 2 | Tap **Save** | "Keep the expense name on one line." under Expense name and nothing is saved. If the phone's browser turned the line break into a space when pasting, the expense is saved as one line, "Fuel Parking"; it is never saved on two lines |
| 3 | If the error is shown: clear the field, type `Parking`, tap **Save** | "Parking $5.00" is added |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
