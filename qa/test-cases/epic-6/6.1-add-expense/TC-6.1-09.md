# TC-6.1-09: Save with no signal shows the red banner with Try again and keeps what was typed

| Field | Value |
|---|---|
| **ID** | TC-6.1-09 |
| **Title** | Save with no signal shows the red banner with Try again and keeps what was typed |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC13 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Fix porch light` is open; the New expense sheet is open |
| **Test data** | `Bulbs`, `12` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type the name and the amount; turn on airplane mode; tap **Save** | A red banner at the top of the sheet: a red ⓘ, "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** inside it; `Bulbs` and $12.00 stay in the fields |
| 2 | Turn off airplane mode; tap **Try again** | The sheet closes; "Bulbs $12.00" is added once |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
