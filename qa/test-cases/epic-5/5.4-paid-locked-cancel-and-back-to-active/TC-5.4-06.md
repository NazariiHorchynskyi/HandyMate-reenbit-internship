# TC-5.4-06: After Move to Active a rejected Estimate leaves the Invoice Pending; Revise comes back only after the Invoice is deleted

| Field | Value |
|---|---|
| **ID** | TC-5.4-06 |
| **Title** | After Move to Active a rejected Estimate leaves the Invoice Pending; Revise comes back only after the Invoice is deleted |
| **User story** | #257 · 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active |
| **Covers** | AC6, AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix ceiling fan`: the standard Estimate approved from the link, so it has its Pending Invoice; then **Cancel job** and **Move to Active** (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the Estimate screen tap **Generate link**, **Copy link**; open the link in a private tab; tap **Reject**, type `Too late`, **Send** | "You rejected this estimate on MM/DD/YYYY." |
| 2 | In the app open the Job | Estimate **Rejected**; the Invoice still **Pending** |
| 3 | Open the Estimate | **Rejected** with the comment; a lock icon and the grey line "To change this estimate, delete the invoice first."; no **Revise** |
| 4 | Open the Invoice; tap **Edit**, **Delete**, then **Delete** in "Delete this invoice?" | The Job: "No invoice yet." with no **Add invoice** (the Estimate is Rejected, Story 5.2) |
| 5 | Open the Estimate | No grey line; **Revise** is back |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
