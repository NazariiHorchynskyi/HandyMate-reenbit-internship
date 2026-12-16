# TC-5.1-05: "Set up tax rate" on the Invoice when the tax rate isn't set

| Field | Value |
|---|---|
| **ID** | TC-5.1-05 |
| **Title** | "Set up tax rate" on the Invoice when the tax rate isn't set |
| **User story** | #254 · 5.1 Invoice created automatically when the Estimate is approved |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | TC-5.1-01 done |
| **Test data** | Tax rate 0, then back to 8.25% |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | More › **Tax & Time zone**: set the rate to 0, tap **Save** | The rate is 0 |
| 2 | Open the Invoice, tap **Edit**, tap **+** on `Copper pipe 1/2"`, tap **Save** | The pop-up "Set up tax rate": "This invoice has taxable items, but your tax rate isn't set up yet."; nothing is saved |
| 3 | Close the pop-up with ✕ | The form stays as it was: `Copper pipe 1/2"` × 3 |
| 4 | Tap **Cancel** › **Discard**; set the rate back to 8.25% | The Invoice is unchanged: × 2, Total $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
