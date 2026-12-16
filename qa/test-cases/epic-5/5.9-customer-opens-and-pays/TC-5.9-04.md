# TC-5.9-04: Pay makes the Invoice Paid; the page shows "✓ Paid MM/DD/YYYY." with no buttons, also later

| Field | Value |
|---|---|
| **ID** | TC-5.9-04 |
| **Title** | Pay makes the Invoice Paid; the page shows "✓ Paid MM/DD/YYYY." with no buttons, also later |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC5, AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Replace kitchen faucet`, Pending; the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Pay $187.36**, then **Pay** | **Pay** shows a spinner; then the Invoice page: "✓ Paid MM/DD/YYYY." with today's date; no **Reject** and no **Pay** |
| 2 | Close the private tab; open the link in a new private tab | The same "✓ Paid MM/DD/YYYY."; no buttons |
| 3 | Add `/pay` to the end of the link and open it | The Invoice page with "✓ Paid MM/DD/YYYY.", not the Payment page |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
