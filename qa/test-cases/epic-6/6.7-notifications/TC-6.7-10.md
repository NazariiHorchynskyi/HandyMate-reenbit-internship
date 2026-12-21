# TC-6.7-10: The bell is only on the tab screens, and Back on Notifications returns to the screen it came from

| Field | Value |
|---|---|
| **ID** | TC-6.7-10 |
| **Title** | The bell is only on the tab screens, and Back on Notifications returns to the screen it came from |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC2, AC3 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as Provider A; there is at least one Job with an Estimate and one Customer |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On Customers tap the bell | Notifications with "‹ Customers" on the left |
| 2 | Tap **‹ Customers** | The Customers screen; Customers is highlighted at the bottom |
| 3 | On More tap the bell; then tap **‹ More** | Notifications with "‹ More"; the back returns to More |
| 4 | Open a Job, its Estimate, a Customer card, an archived Customer card, More › Estimates & Invoices, and Notifications itself; look at the top right of each | No bell on any of them: the bell is only on Home, Jobs, Customers and More |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
