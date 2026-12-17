# TC-5.3-03: Generate link shows "The link works until …" and Copy link; Paid in cash stays

| Field | Value |
|---|---|
| **ID** | TC-5.3-03 |
| **Title** | Generate link shows "The link works until …" and Copy link; Paid in cash stays |
| **User story** | #256 · 5.3 Invoice screen, Generate link and Copy link |
| **Covers** | AC2, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Fix leaking faucet` with its Pending Invoice I-NNNN (standard items), no link yet (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice; tap **Generate link** | **Copy link** in its place; above it "The link works until MM/DD/YYYY." (today + 7 days) |
| 2 | Look under Total | **Paid in cash** is still there |
| 3 | Tap **Copy link** | The toast "Link copied." |
| 4 | Go back to the Job and open the Invoice again | Still **Copy link** with the same "works until" date; the label is still **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
