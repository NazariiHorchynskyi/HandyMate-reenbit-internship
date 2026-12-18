# TC-6.7-07: The Provider's own actions create no notification

| Field | Value |
|---|---|
| **ID** | TC-6.7-07 |
| **Title** | The Provider's own actions create no notification |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC13 |
| **Priority** | Medium |
| **Pre-conditions** | No new notifications. The Jobs of TC-6.7-03: `Fix dryer vent` (Estimate Rejected), `Seal window` (Invoice Rejected), `Tune up AC` (Invoice Pending) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Revise and **Save** the Estimate of `Fix dryer vent` and the Invoice of `Seal window` | Both are Pending |
| 2 | On `Seal window` tap **Paid in cash**, **Yes, paid**; on `Tune up AC` tap **…** › **Cancel job**, confirm, then **Move to Active** | Done; no message about a notification |
| 3 | Go to Home | No red dot on the bell |
| 4 | Tap the bell | "No new notifications." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
