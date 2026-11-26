# TC-2.4-03: Save on an empty form shows an error under each field and saves nothing

| Field | Value |
|---|---|
| **ID** | TC-2.4-03 |
| **Title** | Save on an empty form shows an error under each field and saves nothing |
| **User story** | 2.4 My Items: manage catalog items · task #163 |
| **Covers** | AC4, AC5, AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` with 2 items (after TC-2.4-02). On **My Items** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add new item** | The empty form "Add new item" opens; nothing is selected |
| 2 | Tap **Save** without entering anything | The form stays open; nothing is saved. Red errors in words replace the grey hints: "Add an item name." under Item name, "Enter a price." under Unit price, "Choose Service or Material." under Type, "Choose Taxable or Not taxable." under Tax status; the fields and radio buttons are red. The cursor is in Item name and the keyboard is open |
| 3 | Tap **Cancel** | The form closes at once, with no "Discard changes?" (nothing was entered) |
| 4 | Look at the list | Still 2 items; no new item |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 (from `/api/status`, last migration 2026-11-25) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
