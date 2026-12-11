# TC-4.9-02: The comment takes up to 1,000 characters; Send turns inactive again when the field is emptied

| Field | Value |
|---|---|
| **ID** | TC-4.9-02 |
| **Title** | The comment takes up to 1,000 characters; Send turns inactive again when the field is emptied |
| **User story** | 4.9 Customer rejects the Estimate |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Replace water heater` of TC-4.9-01: Estimate Pending, the link is open in a private tab |
| **Test data** | The 1,001-character text (see the README) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Reject**; paste the 1,001-character text into the field | The field keeps 1,000 characters: the text ends with `0`, the `X` isn't there |
| 2 | Put the cursor at the end and type one more letter | Nothing is added |
| 3 | Delete all the text | **Send** is inactive |
| 4 | Tap ✕ | The sheet closes; the page still shows **Reject** and **Approve** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
