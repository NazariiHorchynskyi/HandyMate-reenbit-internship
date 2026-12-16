# TC-5.3-05: After 7 days the link stops; Generate link makes the same link work again

| Field | Value |
|---|---|
| **ID** | TC-5.3-05 |
| **Title** | After 7 days the link stops; Generate link makes the same link work again |
| **User story** | #256 · 5.3 Invoice screen, Generate link and Copy link |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Seal leaky window` with the standard Invoice, its link generated and copied 7 days before the run (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice of `Seal leaky window` | **Pending**, the same I-NNNN; **Generate link** at the bottom again (no "works until" line) |
| 2 | Open the old link in a private tab | "This link has expired." |
| 3 | In the app tap **Generate link** | **Copy link**; "The link works until MM/DD/YYYY." (today + 7 days); the number and **Pending** stay the same |
| 4 | Reload the old link in the private tab | The Customer's page of the same Invoice opens again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Not run: the data is ready (I-0006 of `Seal leaky window`, link generated on 2026-12-16, "works until 12/23/2026"); run on 2026-12-24 or later |
| **Bug ID** | — |
| **Tested by · Date** | — |
