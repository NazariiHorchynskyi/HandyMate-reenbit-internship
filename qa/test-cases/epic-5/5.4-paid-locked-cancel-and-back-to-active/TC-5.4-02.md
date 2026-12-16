# TC-5.4-02: Move to Active makes the Invoice Pending; its link works again only after Generate link, the same link and number

| Field | Value |
|---|---|
| **ID** | TC-5.4-02 |
| **Title** | Move to Active makes the Invoice Pending; its link works again only after Generate link, the same link and number |
| **User story** | #257 · 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active |
| **Covers** | AC4, AC5 |
| **Priority** | High |
| **Pre-conditions** | TC-5.4-01 done: `Fix leaking faucet` is Canceled |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Job; tap **…** › **Move to Active** | No pop-up; the Job is **Active**; the Invoice row shows **Pending**, the same I-NNNN |
| 2 | Open the Invoice | **Pending**; **Generate link** at the bottom (no "works until" line); **Edit** and **Paid in cash** are back |
| 3 | Reload the link in the private tab | "This link has expired." |
| 4 | In the app tap **Generate link** | **Copy link**; "The link works until MM/DD/YYYY." (today + 7 days) |
| 5 | Reload the same link in the private tab | The Customer's page of I-NNNN, **Pending**, with **Reject** and **Pay $187.36** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
