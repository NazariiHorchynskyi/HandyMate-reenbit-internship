# TC-5.3-02: From the Invoices list the back is "‹ Invoices"

| Field | Value |
|---|---|
| **ID** | TC-5.3-02 |
| **Title** | From the Invoices list the back is "‹ Invoices" |
| **User story** | #256 · 5.3 Invoice screen, Generate link and Copy link |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Fix leaking faucet` with its Pending Invoice I-NNNN (standard items), no link yet (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | More › **Estimates & Invoices** › **Invoices**; tap I-NNNN | The same Invoice screen; "‹ Invoices" on its own row with the title under it; **More** is the active tab |
| 2 | Tap "‹ Invoices" | The Invoices tab opens again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
