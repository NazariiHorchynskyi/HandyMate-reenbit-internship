# TC-5.4-03: Back to Active, the approved Estimate is Pending again and can't be changed while the Job has an Invoice

| Field | Value |
|---|---|
| **ID** | TC-5.4-03 |
| **Title** | Back to Active, the approved Estimate is Pending again and can't be changed while the Job has an Invoice |
| **User story** | #257 · 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active |
| **Covers** | AC4, AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Replace garbage disposal`: Approved Estimate E-NNNN and Pending Invoice I-NNNN made from it (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Job; tap **…** › **Cancel job** and confirm | The Job, the Estimate and the Invoice are **Canceled** |
| 2 | Tap **…** › **Move to Active** | No pop-up; the Job is **Active**; the Estimate row and the Invoice row show **Pending** |
| 3 | Tap the Estimate row | **Pending** (the earlier approval no longer counts); under the status label a lock icon and the grey line "To change this estimate, delete the invoice first."; no **Edit** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
