# TC-5.7-08: Cancel closes at once with no changes and asks "Discard changes?" with changes

| Field | Value |
|---|---|
| **ID** | TC-5.7-08 |
| **Title** | Cancel closes at once with no changes and asks "Discard changes?" with changes |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC11, AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice screen of `Fix kitchen sink` is open (standard items) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Edit**, then **Cancel** without changing anything | The form closes with no question |
| 2 | Tap **Edit**; tap + on `AC repair`; tap **Cancel** | "Discard changes?" with **Keep editing** and **Discard** |
| 3 | Tap **Keep editing** | The form stays open; `AC repair` × 2 |
| 4 | Tap **Cancel**, then **Discard** | The Invoice screen: `AC repair` × 1, $187.36; nothing was saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
