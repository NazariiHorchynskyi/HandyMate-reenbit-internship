# TC-2.4-07: Search filters by part of the name as you type, ignoring case and word order

| Field | Value |
|---|---|
| **ID** | TC-2.4-07 |
| **Title** | Search filters by part of the name as you type, ignoring case and word order |
| **User story** | 2.4 My Items: manage catalog items · task #154, #160 |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` with the 8 items of TC-2.4-06. On **My Items** |
| **Test data** | `a` · `REP` · `repair faucet` · `filt` · `Xyz` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `a` in **Search items** | The list filters at once, from the first character: only names with "a" stay; `Cooper pipe 1/2"`, `#2 filter` and `3/4" pipe` are gone |
| 2 | Clear the field; type `REP` | Both `AC repair` and `faucet repair`: the match ignores case |
| 3 | Clear the field; type `repair faucet` | Only `faucet repair`: the words match in any order |
| 4 | Clear the field; type `filt` | Only `#2 filter`: part of a word matches |
| 5 | Clear the field; type `Xyz` | "No items found."; **Add new item** stays at the bottom |
| 6 | Clear the field | The full list of 8 items is back |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · Samsung Galaxy A31, Android 12, Chrome, Incognito tab · iPhone 12 Pro, iOS 27.0.1, Safari (step 2 only) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (Android) · QA-1 (iPhone) · 2026-11-26 |
