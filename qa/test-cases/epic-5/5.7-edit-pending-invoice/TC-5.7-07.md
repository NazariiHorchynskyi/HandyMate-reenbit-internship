# TC-5.7-07: Save is active only with a change and at least one line

| Field | Value |
|---|---|
| **ID** | TC-5.7-07 |
| **Title** | Save is active only with a change and at least one line |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Edit form of `Fix kitchen sink` is open (standard items) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at **Save** with no changes | Inactive |
| 2 | Tap + on `AC repair` | **Save** is active |
| 3 | Tap − on `AC repair` | × 1 again, as saved; **Save** is inactive |
| 4 | Tap × on both lines | No lines left; **Save** is inactive |
| 5 | Tap **Choose items**; select `AC repair`; tap **Save** in the sheet | One line, a change from the saved Invoice; **Save** is active |
| 6 | Tap **Cancel**, then **Discard** | The Invoice screen with the standard items |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
