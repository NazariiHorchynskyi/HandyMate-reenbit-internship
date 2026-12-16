# TC-5.7-04: At 20 lines Choose items is inactive with "An invoice can have up to 20 items."

| Field | Value |
|---|---|
| **ID** | TC-5.7-04 |
| **Title** | At 20 lines Choose items is inactive with "An invoice can have up to 20 items." |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC4, AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. `QA Item 01` … `QA Item 20` in My Items (see the README); the Edit form of `Fix kitchen sink` is open (standard items) |
| **Test data** | `QA Item 01` … `QA Item 18` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Choose items**; select `QA Item 01` … `QA Item 18`; tap **Save** | 20 lines; **Choose items** is inactive and "An invoice can have up to 20 items." is under it |
| 2 | Tap × on `QA Item 18` | 19 lines; **Choose items** is active; the message is gone |
| 3 | Tap **Choose items**; select `QA Item 19`, then `QA Item 20` | `QA Item 19` is selected; `QA Item 20` isn't, and the sheet shows "An invoice can have up to 20 items." |
| 4 | Tap **Save** in the sheet | 20 lines, with `QA Item 19` |
| 5 | Tap **Cancel**, then **Discard** | The Invoice screen with only the standard items: nothing was saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
