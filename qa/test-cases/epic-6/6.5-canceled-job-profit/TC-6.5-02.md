# TC-6.5-02: The expenses of a Canceled Job can still be added, edited and deleted; the Profit line stays

| Field | Value |
|---|---|
| **ID** | TC-6.5-02 |
| **Title** | The expenses of a Canceled Job can still be added, edited and deleted; the Profit line stays |
| **User story** | #[ ] · 6.5 Profit of a canceled Job and after Move to Active |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Replace water valve` is Canceled (TC-6.5-01) |
| **Test data** | `Parking`, `5`; then `6` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add `Parking`, `5` | "Parking $5.00" is added; **Total** $55.00; the Profit part still shows only its line |
| 2 | Change `Parking` to `6` | **Total** $56.00; the Profit line is unchanged |
| 3 | Delete `Parking` | **Total** $50.00; the Profit line is unchanged |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
