# TC-5.10-01: Reject opens "What would you like changed?"; Send is inactive while empty; ✕ sends nothing

| Field | Value |
|---|---|
| **ID** | TC-5.10-01 |
| **Title** | Reject opens "What would you like changed?"; Send is inactive while empty; ✕ sends nothing |
| **User story** | #[ ] · 5.10 Customer rejects the Invoice |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix bathroom fan` with the standard Invoice, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab |
| **Test data** | Comment `Can you do $170?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Reject** | A bottom sheet: "What would you like changed?", ✕, an empty text field, "Required · up to 1,000 characters" and **Send**, inactive |
| 2 | Type three spaces | **Send** stays inactive |
| 3 | Clear the field; type the comment | **Send** becomes active |
| 4 | Tap ✕ | The sheet closes; the page still shows **Reject** and **Pay $187.36** |
| 5 | Tap **Reject** again | The sheet opens with the comment typed before |
| 6 | Tap ✕; in the app open the Invoice | Still **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: **Reject** on the Customer's Invoice page shows "Coming soon"; Story 5.10 isn't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
