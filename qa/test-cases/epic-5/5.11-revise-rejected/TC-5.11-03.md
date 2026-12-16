# TC-5.11-03: Save makes the Invoice Pending with the same number and link, a new 7 days and Copy link

| Field | Value |
|---|---|
| **ID** | TC-5.11-03 |
| **Title** | Save makes the Invoice Pending with the same number and link, a new 7 days and Copy link |
| **User story** | #[ ] · 5.11 Revise a Rejected Invoice |
| **Covers** | AC3, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix bathroom fan` with the Rejected Invoice; note its I-NNNN |
| **Test data** | − on `Copper pipe 1/2"` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Revise**; tap − on `Copper pipe 1/2"` | × 1; Subtotal $162.49, Sales tax (8.25%) $12.38, Total $174.87 |
| 2 | Tap **Save** | The Invoice screen: **Pending**, the same I-NNNN, Total $174.87; no comment; **Edit** in the header |
| 3 | Look under Total | "The link works until MM/DD/YYYY." with today + 7 days, and **Copy link**; **Paid in cash** |
| 4 | Open the same link in a new private tab | The Invoice page: `Copper pipe 1/2"` "$12.49 × 1", Total $174.87, **Reject** and **Pay $174.87** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: needs a Rejected Invoice; Stories 5.10 and 5.11 aren't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
