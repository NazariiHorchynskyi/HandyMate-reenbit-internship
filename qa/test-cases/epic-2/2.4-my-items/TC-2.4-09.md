# TC-2.4-09: The ⋮ menu shows the item name, Edit and Delete item, and closes without changes

| Field | Value |
|---|---|
| **ID** | TC-2.4-09 |
| **Title** | The ⋮ menu shows the item name, Edit and Delete item, and closes without changes |
| **User story** | 2.4 My Items: manage catalog items · task #160 |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **My Items**. iPhone: the item `Drain cleaning.`; Android: `Free estimate` |
| **Test data** | iPhone: name `Drain cleaning` (no full stop) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap ⋮ on the item | A bottom sheet opens: the item name at the top, **Edit** (filled blue, white text) and **Delete item** (white, red text and red border); no other buttons |
| 2 | Tap the dimmed screen above the menu | The menu closes; nothing changes |
| 3 | Tap ⋮ again; swipe the menu down | The menu closes; nothing changes |
| 4 | Tap ⋮ again; tap **Edit** | The form "Edit item" opens with the item |
| 5 | iPhone: change the name to `Drain cleaning`, tap **Save**. Android: tap **Cancel** | iPhone: the list shows `Drain cleaning`. Android: the form closes with no question |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
