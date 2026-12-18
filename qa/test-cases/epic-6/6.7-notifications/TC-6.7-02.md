# TC-6.7-02: A Customer's answer puts a red dot with no number on the bell of every tab screen

| Field | Value |
|---|---|
| **ID** | TC-6.7-02 |
| **Title** | A Customer's answer puts a red dot with no number on the bell of every tab screen |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC1, AC2 |
| **Priority** | High |
| **Pre-conditions** | No new notifications. Job `Tune up AC`: the standard Estimate, Pending, its link open in a private tab |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Approve**, then **Approve** in the pop-up | The Customer's page says the Estimate was approved |
| 2 | In the app go to Home (reload it if it was open) | A red dot on the bell, with no number |
| 3 | Open Jobs, Customers and More | The same red dot on the bell of each |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
