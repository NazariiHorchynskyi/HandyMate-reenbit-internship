# TC-5.10-03: Send makes the Invoice Rejected; the page shows "You rejected this invoice on…" with no buttons, also later

| Field | Value |
|---|---|
| **ID** | TC-5.10-03 |
| **Title** | Send makes the Invoice Rejected; the page shows "You rejected this invoice on…" with no buttons, also later |
| **User story** | #[ ] · 5.10 Customer rejects the Invoice |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix bathroom fan`: Invoice Pending; the link is open in a private tab |
| **Test data** | Comment `Can you do $170?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Reject**; type the comment; tap **Send** | **Send** shows a spinner; the sheet closes; "You rejected this invoice on MM/DD/YYYY." with today's date; no **Reject** and no **Pay** |
| 2 | Close the private tab; open the link in a new private tab | The same "You rejected this invoice on MM/DD/YYYY."; no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: **Reject** on the Customer's Invoice page shows "Coming soon"; Story 5.10 isn't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
