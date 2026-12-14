# TC-2.5-05: A new item saved with Save to My Items ticked: the picker comes back with it ticked, the toast shows, Save adds it to the Estimate and it is in My Items

| Field | Value |
|---|---|
| **ID** | TC-2.5-05 |
| **Title** | A new item saved with Save to My Items ticked: the picker comes back with it ticked, the toast shows, Save adds it to the Estimate and it is in My Items |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC5, AC6, AC7 |
| **Priority** | High |
| **Pre-conditions** | As TC-2.5-04 step 3: the Add new item form with Item name `QA picker test` |
| **Test data** | Unit price `25`; Service; Taxable; Save to My Items ticked |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Fill in Unit price `25`, **Service**, **Taxable**; leave **Save to My Items** ticked; tap **Save** | **Choose items** comes back with `QA picker test` ticked; the toast "Saved to My Items." with a green check shows above the buttons for about 6 seconds |
| 2 | Tap **Save** in Choose items | Back on the Estimate form: a new Line item `QA picker test`, S, $25.00, Taxable |
| 3 | Save the Estimate; open **More › My Items**, search `QA picker` | `QA picker test`, $25.00, Service, Taxable is in My Items |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
