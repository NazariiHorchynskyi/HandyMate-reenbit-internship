# TC-4.9-02: Over 1,000 characters Send shows "This is too long. Please shorten it."; Send turns inactive again when the field is emptied

| Field | Value |
|---|---|
| **ID** | TC-4.9-02 |
| **Title** | Over 1,000 characters Send shows "This is too long. Please shorten it."; Send turns inactive again when the field is emptied |
| **User story** | 4.9 Customer rejects the Estimate |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Replace water heater` of TC-4.9-01: Estimate Pending, the link is open in a private tab |
| **Test data** | The 1,001-character text (see the README) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Reject**; paste the 1,001-character text into the field | The field shows all the text, with the `X` at the end |
| 2 | Tap **Send** | "This is too long. Please shorten it." under the field; the sheet stays open and nothing is sent |
| 3 | Delete the `X` | The message is gone |
| 4 | Delete all the text | **Send** is inactive |
| 5 | Tap ✕ | The sheet closes; the page still shows **Reject** and **Approve** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
