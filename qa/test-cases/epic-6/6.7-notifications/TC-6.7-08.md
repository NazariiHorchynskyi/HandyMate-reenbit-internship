# TC-6.7-08: Another Provider never sees Provider A's notifications

| Field | Value |
|---|---|
| **ID** | TC-6.7-08 |
| **Title** | Another Provider never sees Provider A's notifications |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC14 |
| **Priority** | Medium |
| **Pre-conditions** | Provider B has no new notifications. Job `Patch drywall` of Provider A: the standard Estimate, its link open in a private tab |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab approve the Estimate | The Customer's page says the Estimate was approved |
| 2 | In the app, as Provider A, go to Home | A red dot on the bell |
| 3 | In another private tab sign in as Provider B; look at the bell; tap it | No red dot; "No new notifications." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
