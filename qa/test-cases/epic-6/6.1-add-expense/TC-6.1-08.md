# TC-6.1-08: Expenses can be added to a Completed and a Canceled Job

| Field | Value |
|---|---|
| **ID** | TC-6.1-08 |
| **Title** | Expenses can be added to a Completed and a Canceled Job |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC12 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Clean AC filters` is Completed (its Invoice was paid in cash); Job `Check water heater` is Canceled; neither has expenses |
| **Test data** | `Filters`, `30`; `Fuel`, `15` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Clean AC filters`; in the Expenses part tap **Add expense**; add `Filters`, `30` | The New expense sheet opens; after **Save** "Filters $30.00" and **Total** $30.00 |
| 2 | Open `Check water heater`; add `Fuel`, `15` | "Fuel $15.00" and **Total** $15.00 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
