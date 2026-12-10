# TC-4.2-03: Add new item from the picker: the My Items form with Save to My Items ticked on its own card; ticked: the toast and the item in My Items; unticked: the item only on the Estimate; the same name with another price is allowed

| Field | Value |
|---|---|
| **ID** | TC-4.2-03 |
| **Title** | Add new item from the picker: the My Items form with Save to My Items ticked on its own card; ticked: the toast and the item in My Items; unticked: the item only on the Estimate; the same name with another price is allowed |
| **User story** | #245 · 4.2 Line items on an Estimate |
| **Covers** | AC8, AC9, AC10, AC11, AC16 |
| **Priority** | High |
| **Pre-conditions** | Job J3 with no Estimate: **Add estimate**, **Choose items**, tick `Hedge trimming` |
| **Test data** | New item 1: `Gutter cleaning`, $95.00, Service, Not taxable. New item 2: `Hedge trimming`, $150.00, Service, Not taxable |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add new item** | The Add new item form as a bottom sheet, the same fields as in My Items; **Save to My Items** is ticked, on its own light blue card with a bold label |
| 2 | Tap anywhere on the card, then again | It unticks, then ticks again; the card stays light blue both times |
| 3 | Enter new item 1 with the card ticked, **Save** | The picker comes back: `Hedge trimming` still ticked, `Gutter cleaning` ticked too; the toast "Saved to My Items." above the buttons: white card, soft shadow, green check, bold text, no button; it goes after about 6 seconds |
| 4 | Tap **Save** in the picker | Both items are on the form |
| 5 | **Choose items**, **Add new item**, enter new item 2, untick the card, **Save**, then **Save** in the picker | No toast; `Hedge trimming` $150.00 is on the form; the price can't be changed in the row |
| 6 | Save the Estimate, open More → My Items | `Gutter cleaning` $95.00 is there; `Hedge trimming` $150.00 isn't; the old `Hedge trimming` keeps its price |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Run note:** on the first try **Save to My Items** was left ticked by mistake; the clean retry passed.
