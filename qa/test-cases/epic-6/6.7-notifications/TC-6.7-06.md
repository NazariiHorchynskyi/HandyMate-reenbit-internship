# TC-6.7-06: When the list can't load it shows "Couldn't load." with Try again; See all stays

| Field | Value |
|---|---|
| **ID** | TC-6.7-06 |
| **Title** | When the list can't load it shows "Couldn't load." with Try again; See all stays |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC9, AC10 |
| **Priority** | Low |
| **Pre-conditions** | Signed in as Provider A, on Home |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode; tap the bell | "Couldn't load.", "Check your signal and try again." and **Try again**, outlined; **See all estimates & invoices** is still pinned |
| 2 | Turn off airplane mode; tap **Try again** | The list, or "No new notifications." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
