# TC-5.1-06: Saving the Invoice with no signal keeps what was entered

| Field | Value |
|---|---|
| **ID** | TC-5.1-06 |
| **Title** | Saving the Invoice with no signal keeps what was entered |
| **User story** | #254 · 5.1 Invoice created automatically when the Estimate is approved |
| **Covers** | AC9 |
| **Priority** | Medium |
| **Pre-conditions** | TC-5.1-01 done |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice, tap **Edit**, tap **+** on `Copper pipe 1/2"` | `Copper pipe 1/2"` × 3 |
| 2 | Turn on Airplane mode and Wi-Fi off; tap **Save** | Red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; still × 3 |
| 3 | Turn the signal back on; tap **Try again** | The Invoice screen: **Pending**, the same I-NNNN, `Copper pipe 1/2"` × 3; Subtotal $187.47, Sales tax $12.38 (the pipe is Not taxable), Total $199.85 |
| 4 | Edit back to × 2 and tap **Save** | Total $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
