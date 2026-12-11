# TC-4.9-01: Reject opens "What would you like changed?" with Send inactive; ✕ closes it and nothing changes

| Field | Value |
|---|---|
| **ID** | TC-4.9-01 |
| **Title** | Reject opens "What would you like changed?" with Send inactive; ✕ closes it and nothing changes |
| **User story** | 4.9 Customer rejects the Estimate |
| **Covers** | AC1, AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Replace water heater` for `QA Customer A` with the standard Estimate, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab |
| **Test data** | Comment `Can you do $150?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab, tap **Reject** | A bottom sheet: "What would you like changed?", ✕, an empty text field, "Required · up to 1,000 characters" and **Send**, inactive |
| 2 | Type the comment | **Send** becomes active |
| 3 | Tap ✕ | The sheet closes; the page still shows **Reject** and **Approve**, with no rejection line |
| 4 | In the app, open Jobs › `Replace water heater` | The Estimate row still shows the **Pending** label |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
