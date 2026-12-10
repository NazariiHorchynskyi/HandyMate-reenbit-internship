# TC-4.1-02: With one item Save is active; the saved Estimate is Pending, gets a number and today's date, and opens its screen

| Field | Value |
|---|---|
| **ID** | TC-4.1-02 |
| **Title** | With one item Save is active; the saved Estimate is Pending, gets a number and today's date, and opens its screen |
| **User story** | #244 · 4.1 Estimate form from a Job |
| **Covers** | AC2, AC7, AC8, AC10 |
| **Priority** | High |
| **Pre-conditions** | Job J1 has no Estimate (after TC-4.3-01); tap **Add estimate** |
| **Test data** | `Mulch, 3 cubic yards` (Taxable) and `Lawn mowing and edging` (Not taxable) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Choose items** | "Choose items" opens as a bottom sheet over the form |
| 2 | Tick both items, tap **Save** in the sheet | The sheet closes; the items are on the form instead of the grey rows; the totals change; **Save** is active |
| 3 | Tap **Save** | The Estimate screen opens: "‹ Job" on the left, the title "Estimate E-000n", the **Pending** label and **Generate link** |
| 4 | Look under the company block | "Estimate E-000n" and "Created" with today's date (MM/DD/YYYY) |
| 5 | Tap "‹ Job" | The Job shows the Estimate row: the number, the created date, the total and **Pending**; no **Add estimate** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-09, 2026-12-10 |

**Note:** write down the number from step 3; TC-4.1-03 uses it.

**Run note:** steps 1–4 run on 2026-12-09, step 5 on 2026-12-10.
