# TC-4.1-03: Numbers go up per Provider; the number of a deleted Estimate isn't used again

| Field | Value |
|---|---|
| **ID** | TC-4.1-03 |
| **Title** | Numbers go up per Provider; the number of a deleted Estimate isn't used again |
| **User story** | #244 · 4.1 Estimate form from a Job |
| **Covers** | AC8, AC9 |
| **Priority** | Medium |
| **Pre-conditions** | TC-4.4-02 done: Job J2's Estimate E-000x was deleted (write x down before the delete). No other Estimate was created after it |
| **Test data** | One item from My Items |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the numbers written down during the run | Each new Estimate got the next number: E-0001, E-0002…, one up from the one before |
| 2 | On Job J2 tap **Add estimate**, add one item, **Save** | It gets E-000(x+1): the deleted number E-000x isn't used again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Run note:** E-0002 was deleted; the next Estimate got E-0003, so the number wasn't used again.
