# TC-5.4-04: When the Customer approves the Estimate again, no new Invoice is made; the Invoice can be paid

| Field | Value |
|---|---|
| **ID** | TC-5.4-04 |
| **Title** | When the Customer approves the Estimate again, no new Invoice is made; the Invoice can be paid |
| **User story** | #257 · 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active |
| **Covers** | AC6 |
| **Priority** | High |
| **Pre-conditions** | TC-5.4-03 done |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the Estimate screen tap **Generate link**, **Copy link**; open the link in a private tab; tap **Approve**, **Yes, approve** | "You approved this estimate on MM/DD/YYYY." |
| 2 | In the app open the Job | Estimate **Approved**; still one Invoice row, the same I-NNNN, **Pending** |
| 3 | Open the Invoice; tap **Paid in cash**, then **Yes, paid** | **Paid**; "Paid in cash" under Total |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
