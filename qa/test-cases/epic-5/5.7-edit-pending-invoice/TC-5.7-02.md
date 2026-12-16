# TC-5.7-02: The Item picker: search, Add new item, My Items A–Z, several at once; items on the Invoice are grey

| Field | Value |
|---|---|
| **ID** | TC-5.7-02 |
| **Title** | The Item picker: search, Add new item, My Items A–Z, several at once; items on the Invoice are grey |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Edit form of `Fix kitchen sink` is open (standard items) |
| **Test data** | Search `pipe` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Choose items** | A bottom sheet "Choose items" with "Search items", **Add new item** and My Items A–Z |
| 2 | Look at `AC repair` and `Copper pipe 1/2"` | Both grey; a tap doesn't select them |
| 3 | Type `pipe` in the search | Only `Copper pipe 1/2"`, grey |
| 4 | Clear the search; tap two items that aren't on the Invoice; tap the second one again | The first is selected, the second is selected and then unselected |
| 5 | Tap the second item again; tap **Save** | The sheet closes; both items are added as new lines, × 1 each; the totals change |
| 6 | Tap **Cancel**, then **Discard** | The Invoice screen with the standard items and $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
