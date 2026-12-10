# TC-4.3-02: A Taxable item with the rate not set up or 0%: Save is refused with "Set up tax rate"; Go to Settings returns with everything kept; with no Taxable items 0% saves as usual

| Field | Value |
|---|---|
| **ID** | TC-4.3-02 |
| **Title** | A Taxable item with the rate not set up or 0%: Save is refused with "Set up tax rate"; Go to Settings returns with everything kept; with no Taxable items 0% saves as usual |
| **User story** | #246 · 4.3 Tax and totals on an Estimate |
| **Covers** | AC5, AC6, AC7, AC8 |
| **Priority** | High |
| **Pre-conditions** | Tax & time zone rate set to 0% (write down the old rate). Job J5 with no Estimate |
| **Test data** | `Mulch, 3 cubic yards` (Taxable); `Hedge trimming` (Not taxable) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | **Add estimate**, add `Mulch, 3 cubic yards`, **Save** | Not saved; a pop-up "Set up tax rate", "This estimate has taxable items, but your tax rate isn't set up yet.", one button **Go to Settings** and ✕ |
| 2 | Tap **Go to Settings** | Tax & time zone opens with "‹ Estimate" on the left |
| 3 | Set 8.25%, save, tap "‹ Estimate" | Back on the form; Mulch is still there; the tax line shows 8.25% |
| 4 | Tap **Cancel**, then **Discard** | The form closes; Job J5 has no Estimate |
| 5 | Set the rate to 0% again; on Job J2 add an Estimate with only `Hedge trimming`, **Save** | Saved as usual, no pop-up |
| 6 | Set the rate back to 8.25%. On J2's Estimate tap **Generate link**, **Copy link**, open the link in a private tab | The Customer's page has no tax line: Subtotal and Total $120.00 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Note:** keep the link of J2 copied (for example in Notes): TC-4.4-02 uses it.
