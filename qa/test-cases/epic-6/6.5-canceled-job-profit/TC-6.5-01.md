# TC-6.5-01: A Canceled Job shows only "Profit isn't counted for a canceled job."

| Field | Value |
|---|---|
| **ID** | TC-6.5-01 |
| **Title** | A Canceled Job shows only "Profit isn't counted for a canceled job." |
| **User story** | #[ ] · 6.5 Profit of a canceled Job and after Move to Active |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as Provider A. Job `Replace water valve` is open: Invoice Pending, expenses $50.00, "Profit $124.98" |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **…** › **Cancel job** and confirm | The Job is Canceled |
| 2 | Look at the Profit part | Only "Profit isn't counted for a canceled job.", grey, in a white card as the other empty parts; no numbers, no Profit and no Loss |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
