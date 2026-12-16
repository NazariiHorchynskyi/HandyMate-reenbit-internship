# TC-5.9-03: Pay opens the Payment page; Cancel returns to the Invoice and changes nothing

| Field | Value |
|---|---|
| **ID** | TC-5.9-03 |
| **Title** | Pay opens the Payment page; Cancel returns to the Invoice and changes nothing |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Replace kitchen faucet`, Pending; the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Pay $187.36** | The Payment page: "Payment", `QA Handy Services`, "Invoice I-NNNN · Replace kitchen faucet", "Amount to pay" $187.36, "This is a test payment. No real money is charged."; **Cancel** and **Pay** |
| 2 | Tap **Cancel** | The Invoice page with **Reject** and **Pay $187.36** |
| 3 | In the app open the Invoice | Still **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
