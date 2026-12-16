# TC-5.8-02: Delete asks "Delete this invoice?" with Keep invoice first; Keep invoice changes nothing

| Field | Value |
|---|---|
| **ID** | TC-5.8-02 |
| **Title** | Delete asks "Delete this invoice?" with Keep invoice first; Keep invoice changes nothing |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Edit form of `Fix ceiling leak` is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Delete** | A pop-up "Delete this invoice?" with **Keep invoice** first (filled blue, in focus) and **Delete** below it (white, red text and red border) |
| 2 | Tap **Keep invoice** | The pop-up closes; the form is still open with the same items |
| 3 | Tap **Cancel** | The Invoice screen: **Pending**, the same I-NNNN and $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
