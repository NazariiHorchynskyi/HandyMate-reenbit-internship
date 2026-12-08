# TC-3.8-06: Empty states: jobs but no Visits in the next 3 days; no jobs at all

| Field | Value |
|---|---|
| **ID** | TC-3.8-06 |
| **Title** | Empty states: jobs but no Visits in the next 3 days; no jobs at all |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC5, AC17, AC18 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+0107@[domain]` (no Jobs) |
| **Test data** | A Job with a Visit in a week |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Home** | "Welcome" (or "Welcome," with the business name); "No jobs yet." and "Tap Add job below to create your first one."; no **See all jobs** |
| 2 | Create a Job (Add job) with a Visit one week from today, open **Home** | "Here's what's next"; "No visits in the next 3 days." and "Tap Add job below to plan one."; **See all jobs** under them; no count next to the heading |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** step 2 with a new Customer `Week Test` (week@example.com) and a Job `Week job` with a Visit on 12/09.
