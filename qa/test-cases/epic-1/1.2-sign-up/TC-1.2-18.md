# TC-1.2-18: After sign-in, the bottom bar shows Jobs and More, and More opens an empty screen titled "More"

| Field | Value |
|---|---|
| **ID** | TC-1.2-18 |
| **Title** | After sign-in, the bottom bar shows Jobs and More, and More opens an empty screen titled "More" |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | 1.2-T7 (navigation shows only screens that exist; the More screen has the title "More" and an empty list) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in |
| **Test data** | Email `qa+0122@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Sign in and look at the bottom of the screen | A tab bar with two items, **Jobs** and **More**, each an icon and a word; no Calendar or Customers yet; the active Jobs tab is blue |
| 2 | Tap **More** | A screen titled "More" with an empty list; the More tab is blue |
| 3 | Tap **Jobs** | The Jobs screen; the Jobs tab is blue |
| 4 | Open More again and tap the browser's Back button (‹ at the bottom of Safari) | The previous screen, Jobs, opens without errors |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-13; QA-1 (Android) · 2026-11-14 |
