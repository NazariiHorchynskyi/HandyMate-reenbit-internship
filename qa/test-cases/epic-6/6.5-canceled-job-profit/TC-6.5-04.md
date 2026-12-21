# TC-6.5-04: After the Invoice is deleted the Profit waits; the new Invoice from the approved Estimate brings it back

| Field | Value |
|---|---|
| **ID** | TC-6.5-04 |
| **Title** | After the Invoice is deleted the Profit waits; the new Invoice from the approved Estimate brings it back |
| **User story** | #[ ] · 6.5 Profit of a canceled Job and after Move to Active |
| **Covers** | AC4, AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Replace water valve` is Active again (TC-6.5-03); note the Invoice number I-NNNN |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Estimate | "To change this estimate, delete the invoice first." |
| 2 | Open the Invoice; tap **Edit**, **Delete**, then **Delete**; go back to the Job | The Profit part shows "The profit shows once this job has an invoice." |
| 3 | Open the Estimate; tap **Generate link**, then **Copy link** (after Move to Active the old link shows "This link has expired."); in a private tab tap **Approve**, then **Yes, approve** in the pop-up | The Customer's page says the Estimate was approved |
| 4 | In the app open the Job | A new Invoice with a new number, not the deleted one's; "Profit $124.98", counted from the new Invoice |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
