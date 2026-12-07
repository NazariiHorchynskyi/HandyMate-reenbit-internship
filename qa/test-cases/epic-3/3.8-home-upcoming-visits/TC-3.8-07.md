# TC-3.8-07: Without a signal Home shows "Couldn't load." with Try again

| Field | Value |
|---|---|
| **ID** | TC-3.8-07 |
| **Title** | Without a signal Home shows "Couldn't load." with Try again |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC19 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode, tap **Jobs**, then **Home** (not a page reload: a reload offline restarts the app, which shows "The app could not start." as Story 1.1 says) | Only today's date in the header; "Couldn't load.", "Check your signal and try again." and **Try again**; no greeting |
| 2 | Turn airplane mode off, tap **Try again** | Home loads with the Visits |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** a page reload offline shows "The app could not start. Please try again later." (the app needs a signal to start, Story 1.1); the step was changed to tap **Jobs**, then **Home**.
