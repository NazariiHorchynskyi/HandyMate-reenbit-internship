# TC-5.4-01: Cancel job makes its Pending Invoice Canceled; the link says so

| Field | Value |
|---|---|
| **ID** | TC-5.4-01 |
| **Title** | Cancel job makes its Pending Invoice Canceled; the link says so |
| **User story** | #257 · 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix leaking faucet`: no Estimate, Pending Invoice I-NNNN with a link (see README); the link is copied |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Job; tap **…** › **Cancel job** and confirm | The Job is **Canceled**; the Invoice row shows **Canceled** |
| 2 | Tap the Invoice row | The Invoice screen: **Canceled**; no **Edit**, no **Paid in cash**, no **Generate link** or **Copy link** |
| 3 | Open the link in a private tab | "This invoice was canceled." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
