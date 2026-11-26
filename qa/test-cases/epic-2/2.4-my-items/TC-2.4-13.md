# TC-2.4-13: Saving over a change made on the other phone asks to reload

| Field | Value |
|---|---|
| **ID** | TC-2.4-13 |
| **Title** | Saving over a change made on the other phone asks to reload |
| **User story** | 2.4 My Items: manage catalog items · task #163 |
| **Covers** | AC13 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` on both phones, the page reloaded on both. The item `AC repair` $155.00 |
| **Test data** | iPhone: price `160` · Android: price `170` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Android: open `AC repair` $155.00; change nothing | The Edit form is open |
| 2 | iPhone: open the same item; change the price to `160`; tap **Save** | Saved; the iPhone list shows $160.00 |
| 3 | Android: change the price to `170`; tap **Save** | Not saved; at the top an amber banner "This was changed on another device. Reload to see the latest." with **Reload** |
| 4 | Android: tap **Reload** | The form shows the saved price $160.00 |
| 5 | Android: tap **Cancel** (and **Discard** if asked) | The form closes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
