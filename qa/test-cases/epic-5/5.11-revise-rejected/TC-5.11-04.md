# TC-5.11-04: The Customer's open page shows "This invoice was just updated."; Refresh shows Reject and Pay

| Field | Value |
|---|---|
| **ID** | TC-5.11-04 |
| **Title** | The Customer's open page shows "This invoice was just updated."; Refresh shows Reject and Pay |
| **User story** | #[ ] · 5.11 Revise a Rejected Invoice |
| **Covers** | AC5, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Reject the Invoice of `Fix bathroom fan` again from the link with `Can you do $170?`, and keep that private tab open |
| **Test data** | + on `Copper pipe 1/2"` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab look at the page | "You rejected this invoice on MM/DD/YYYY."; no buttons |
| 2 | In the app tap **Revise**, + on `Copper pipe 1/2"`, **Save** | **Pending**, Total $187.36 |
| 3 | Go back to the private tab and wait up to 1 minute | "This invoice was just updated. Refresh the page to see the latest version." with **Refresh** |
| 4 | Tap **Refresh** | The latest version: `Copper pipe 1/2"` "$12.49 × 2", Total $187.36, **Reject** and **Pay $187.36** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: needs a Rejected Invoice; Stories 5.10 and 5.11 aren't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
