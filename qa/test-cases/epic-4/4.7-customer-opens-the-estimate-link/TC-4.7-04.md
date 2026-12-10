# TC-4.7-04: The page can't load: "Couldn't load.", "Check your signal and try again." and Try again

| Field | Value |
|---|---|
| **ID** | TC-4.7-04 |
| **Title** | The page can't load: "Couldn't load.", "Check your signal and try again." and Try again |
| **User story** | #250 · 4.7 Customer opens the Estimate link |
| **Covers** | AC10 |
| **Priority** | Medium |
| **Pre-conditions** | Job J1's link open in a private tab |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on Airplane mode, reload the page | "Couldn't load.", "Check your signal and try again." and **Try again** (if the browser shows its own offline page instead, write it down) |
| 2 | Turn off Airplane mode, tap **Try again** | The Estimate page |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Note:** the browser may show its own offline page on a full reload; then try **Refresh** from the banner of TC-4.7-02 with no signal.

**Run note:** Safari showed its own offline page; step 2 was checked by reloading.
