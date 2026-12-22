# TC-2.4-04: Item name takes up to 100 characters on one line, is trimmed, and doesn't have to be unique

| Field | Value |
|---|---|
| **ID** | TC-2.4-04 |
| **Title** | Item name takes up to 100 characters on one line, is trimmed, and doesn't have to be unique |
| **User story** | 2.4 My Items: manage catalog items · task #163 |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` (after TC-2.4-02: `AC repair` $150.00 is in the list). On **My Items** |
| **Test data** | Long name of 105 characters: `AAAAAAAAA1BBBBBBBBB2CCCCCCCCC3DDDDDDDDD4EEEEEEEEE5FFFFFFFFF6GGGGGGGGG7HHHHHHHHH8IIIIIIIII9JJJJJJJJJ0KKKKK` (each block of 10 ends with a digit, so the 100th character is the `0` after the J's) · 3 spaces · `   Drain cleaning   ` · `Faucet` · `AC repair`, `175` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | **Add new item**; paste the long name into Item name | The whole name stays, up to `KKKKK` |
| 2 | Enter Unit price `10`, pick **Service** and **Not taxable**, tap **Save**. Then delete the five `K` and tap **Save** again | First: not saved, "This is too long. Please shorten it." under Item name. Then: saved; the list shows the whole name on several lines |
| 3 | **Add new item**; enter 3 spaces in Item name, `10`, **Service**, **Not taxable**; tap **Save** | Not saved; "Add an item name." under Item name |
| 4 | Tap **Cancel**, then **Discard** | The form closes |
| 5 | **Add new item**; enter `   Drain cleaning   `, `95`, **Service**, **Taxable**; tap **Save** | Saved; in the list the name starts with no space, in line with the other names |
| 6 | Tap the `Drain cleaning` row; tap at the end of Item name; tap **Cancel** | The cursor stands right after the last letter: no spaces at the end |
| 7 | **Add new item**; enter `Faucet` in Item name and press Enter (Return on iPhone, the blue action key on Android) | No new line; the form isn't saved and stays open |
| 8 | Tap **Cancel**, then **Discard** | The form closes |
| 9 | **Add new item**; enter `AC repair`, `175`, **Service**, **Taxable**; tap **Save** | Saved with no error; the list has two `AC repair` items, $150.00 and $175.00 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 (from `/api/status`, last migration 2026-11-25) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed before the change of 2026-12-22 (#709); steps 1–2 need a new run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
