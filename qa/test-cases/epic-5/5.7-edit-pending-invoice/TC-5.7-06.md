# TC-5.7-06: Changing or removing lines never changes My Items

| Field | Value |
|---|---|
| **ID** | TC-5.7-06 |
| **Title** | Changing or removing lines never changes My Items |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Edit form of `Fix kitchen sink` is open (standard items) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap + on `AC repair` and × on `Copper pipe 1/2"`; tap **Save** | The Invoice: `AC repair` × 2 only |
| 2 | Open More › **My Items** | `AC repair` $150.00 and `Copper pipe 1/2"` $12.49 are still there, unchanged |
| 3 | Put the standard items back (**Edit**, − on `AC repair`, **Choose items** › `Copper pipe 1/2"`, + once, **Save**) | $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
