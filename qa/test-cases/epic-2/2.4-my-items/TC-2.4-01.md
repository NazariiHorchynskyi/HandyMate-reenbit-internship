# TC-2.4-01: An empty My Items shows "No items yet" and Add new item

| Field | Value |
|---|---|
| **ID** | TC-2.4-01 |
| **Title** | An empty My Items shows "No items yet" and Add new item |
| **User story** | 2.4 My Items: manage catalog items · task #160 |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as a new account `qa+mi1@[domain]` with no items. On **More** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at **More** | **My Items** is under **Settings** |
| 2 | Tap **My Items** | The screen "My Items" opens with ← Back; the Search field is at the top |
| 3 | Look at the list | "No items yet" and "Add your first item."; no items, none preloaded; **Add new item** at the bottom |
| 4 | Tap ← Back | More opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 (from `/api/status`, last migration 2026-11-25) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
