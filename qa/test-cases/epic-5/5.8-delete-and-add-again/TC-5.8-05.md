# TC-5.8-05: The link of a deleted Invoice shows "This link has expired."

| Field | Value |
|---|---|
| **ID** | TC-5.8-05 |
| **Title** | The link of a deleted Invoice shows "This link has expired." |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The link of `Fix ceiling leak`, copied before it was deleted (TC-5.8-03) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Paste the link into a private tab | Only "This link has expired."; no Invoice, no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
