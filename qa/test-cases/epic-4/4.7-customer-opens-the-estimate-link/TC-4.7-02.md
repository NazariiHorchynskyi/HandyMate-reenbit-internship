# TC-4.7-02: When the Provider changes the Estimate, the open page shows "This estimate was just updated." with Refresh, which shows the latest version

| Field | Value |
|---|---|
| **ID** | TC-4.7-02 |
| **Title** | When the Provider changes the Estimate, the open page shows "This estimate was just updated." with Refresh, which shows the latest version |
| **User story** | #250 · 4.7 Customer opens the Estimate link |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Job J1's link open on the Android phone (or a computer); the Provider signed in on the iPhone |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the iPhone: **Edit**, + on one item, **Save** | Saved |
| 2 | On the open page (don't reload) | A banner "This estimate was just updated." and "Refresh the page to see the latest version." with **Refresh** |
| 3 | Tap **Refresh** | The new total |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Note:** write down how long it took for the banner to show.

**Run note:** run on the same iPhone in a private tab.
