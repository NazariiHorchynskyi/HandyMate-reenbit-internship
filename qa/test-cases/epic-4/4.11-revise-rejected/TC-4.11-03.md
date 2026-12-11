# TC-4.11-03: Save after Revise makes the Estimate Pending with the same number, created date and link; the link's end date doesn't move

| Field | Value |
|---|---|
| **ID** | TC-4.11-03 |
| **Title** | Save after Revise makes the Estimate Pending with the same number, created date and link; the link's end date doesn't move |
| **User story** | 4.11 Revise a Rejected Estimate |
| **Covers** | AC2, AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Rejected Estimate of `Paint front door` is open; the link's end date written down the day before (see the README) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Revise**; tap ✕ on `Copper pipe 1/2"`; tap **Save** | The Estimate screen: the **Pending** label; the same E-NNNN and "Created" date as before; only `AC repair` × 1; Subtotal $150.00, Sales tax (8.25%) $12.38, Total $162.38 |
| 2 | Look at the bottom of the screen | **Copy link** and "The link works until MM/DD/YYYY." with the date written down, not today + 7 days |
| 3 | Tap **Copy link**; paste it in Notes next to the old link | "Link copied."; the link is the same as before |
| 4 | Tap **‹ Job** | The Estimate row shows **Pending** and $162.38 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
