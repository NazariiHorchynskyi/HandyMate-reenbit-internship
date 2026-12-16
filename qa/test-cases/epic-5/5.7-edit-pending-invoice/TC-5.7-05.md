# TC-5.7-05: Add new item from the picker saves to My Items when ticked, and only to this Invoice when unticked

| Field | Value |
|---|---|
| **ID** | TC-5.7-05 |
| **Title** | Add new item from the picker saves to My Items when ticked, and only to this Invoice when unticked |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC6, AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Edit form of `Fix kitchen sink` is open (standard items) |
| **Test data** | `Drain cleaning`, Service, Taxable, $95.00; `AC repair`, Service, Taxable, $140.00 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Choose items**, then **Add new item** | The same form as in My Items; **Save to My Items** is ticked |
| 2 | Enter `Drain cleaning`, Service, Taxable, $95.00; tap **Save** | The toast "Saved to My Items."; the line `Drain cleaning` $95.00 × 1 |
| 3 | Tap **Choose items** › **Add new item**; enter `AC repair`, Service, Taxable, $140.00; untick **Save to My Items**; tap **Save** | No toast; a second line `AC repair` $140.00 × 1; the first `AC repair` stays $150.00 |
| 4 | Tap **Save** of the form; open More › **My Items** | `Drain cleaning` $95.00 is there; one `AC repair`, still $150.00 |
| 5 | Remove `Drain cleaning` and the $140.00 `AC repair` from the Invoice (**Edit**, ×, **Save**) | The Invoice is back to $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
