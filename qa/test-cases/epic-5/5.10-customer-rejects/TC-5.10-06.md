# TC-5.10-06: The Provider gets an email with the Customer's comment

| Field | Value |
|---|---|
| **ID** | TC-5.10-06 |
| **Title** | The Provider gets an email with the Customer's comment |
| **User story** | #[ ] · 5.10 Customer rejects the Invoice |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Fix bathroom fan` was rejected in TC-5.10-03 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the inbox of Provider A's account email | Within a few minutes, an email "QA Customer A rejected invoice I-NNNN" |
| 2 | Open the email | `Fix bathroom fan`, today's date, "Total: $187.36." and "Comment: “Can you do $170?”"; no button or link |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: **Reject** on the Customer's Invoice page shows "Coming soon"; Story 5.10 isn't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
