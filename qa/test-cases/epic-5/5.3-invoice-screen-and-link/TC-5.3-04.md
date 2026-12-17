# TC-5.3-04: The link opens without sign-in and shows the Customer's page only

| Field | Value |
|---|---|
| **ID** | TC-5.3-04 |
| **Title** | The link opens without sign-in and shows the Customer's page only |
| **User story** | #256 · 5.3 Invoice screen, Generate link and Copy link |
| **Covers** | AC3, AC5 |
| **Priority** | High |
| **Pre-conditions** | TC-5.3-03 done: the link is copied |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Paste the link into a private tab | The Customer's page opens with no sign-in: the Invoice I-NNNN with the company block, the For card, the items and Total $187.36; **Reject** and **Pay $187.36** |
| 2 | Look at the whole page | No **Edit**, no **Paid in cash**, no Expenses, no Profit, no menu of the app |
| 3 | In the app open the Invoice | Still **Pending** (there is no Sent status) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
