# TC-6.4-05: The Profit shows for a Rejected and a Paid Invoice, and still changes with expenses after Paid

| Field | Value |
|---|---|
| **ID** | TC-6.4-05 |
| **Title** | The Profit shows for a Rejected and a Paid Invoice, and still changes with expenses after Paid |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC2, AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Unclog drain`: the Pending Invoice of TC-6.4-04, Profit $141.97 |
| **Test data** | Comment `Can you do $170?`; `Parking`, `10` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice; tap **Generate link**, then **Copy link**; in a private tab tap **Reject**, type the comment, tap **Send** | The Customer's page says the Invoice was rejected |
| 2 | In the app open the Job | The Invoice is Rejected; the Profit part still shows "Profit $141.97" |
| 3 | Open the Invoice; tap **Revise**, then **Save**; tap **Paid in cash**, then **Yes, paid**; go back to the Job | The Job is Completed; "Profit $141.97" |
| 4 | Add `Parking`, `10` | "Expenses" $55.50; "Profit $131.97" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
