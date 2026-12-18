# TC-6.7-04: Opening the list marks all as read; a card can't be tapped; after leaving, the read ones are gone

| Field | Value |
|---|---|
| **ID** | TC-6.7-04 |
| **Title** | Opening the list marks all as read; a card can't be tapped; after leaving, the read ones are gone |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC5, AC6, AC7, AC8 |
| **Priority** | High |
| **Pre-conditions** | Notifications is open with the 4 cards of TC-6.7-03 |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap a card | Nothing happens; the screen stays |
| 2 | Tap "‹ Jobs" | Jobs opens; no red dot on the bell |
| 3 | Tap the bell again | "No new notifications."; the 4 cards are gone |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
