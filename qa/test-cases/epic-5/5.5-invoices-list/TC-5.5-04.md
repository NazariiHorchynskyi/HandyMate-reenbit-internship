# TC-5.5-04: A tap on a card opens the Invoice screen with "‹ Invoices" and the same actions as from the Job

| Field | Value |
|---|---|
| **ID** | TC-5.5-04 |
| **Title** | A tap on a card opens the Invoice screen with "‹ Invoices" and the same actions as from the Job |
| **User story** | 5.5 Invoices list in Estimates & Invoices |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoices described in the README; the **Invoices** tab is open |
| **Test data** | `faucet` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `faucet` in the search; tap the `Fix leaking faucet` card | The Invoice screen: "‹ Invoices" on its own row, the title "Invoice I-NNNN" under it, **Edit**; the **More** tab is selected in the tab bar; the **Pending** label; the sheet; "The link works until MM/DD/YYYY." with **Copy link**; **Paid in cash** under Total |
| 2 | Tap **‹ Invoices** | The **Invoices** tab, with `faucet` still in the search and the same found cards as before the tap (`Fix leaking faucet` and the `QA Lakeside Rentals` one, whose title has "faucet") |
| 3 | Clear the search; tap the `Replace garbage disposal` card | "‹ Invoices"; the **Paid** label; "Paid in cash" and the date it was paid under Total; no **Edit**, no **Paid in cash** button, no **Generate link** or **Copy link** |
| 4 | Open the Job `Replace garbage disposal` from the Jobs tab and tap its Invoice row | The same Invoice screen with the same content and actions, but with "‹ Job" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-17 |
