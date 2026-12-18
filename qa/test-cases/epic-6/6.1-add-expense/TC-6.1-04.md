# TC-6.1-04: An Expense name over 100 characters isn't cut off and shows "This is too long. Please shorten it." on Save; 100 characters save

| Field | Value |
|---|---|
| **ID** | TC-6.1-04 |
| **Title** | An Expense name over 100 characters isn't cut off and shows "This is too long. Please shorten it." on Save; 100 characters save |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC5, AC6, AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Fix porch light` is open; the New expense sheet is open |
| **Test data** | Expense name: `1234567890` written 10 times, then `X` (101 characters); Amount `1` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Paste the 101-character name and type the amount | All 101 characters are in the field, nothing is cut off; no error yet |
| 2 | Tap **Save** | Under Expense name: "This is too long. Please shorten it."; a red border; nothing is saved |
| 3 | Delete the last character, `X` | The error goes away |
| 4 | Tap **Save** | The sheet closes; the row with the 100-character name and $1.00 is added at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
