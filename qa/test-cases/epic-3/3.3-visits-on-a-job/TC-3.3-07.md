# TC-3.3-07: Visits of a Canceled Job and a Visit with a past date are view only

| Field | Value |
|---|---|
| **ID** | TC-3.3-07 |
| **Title** | Visits of a Canceled Job and a Visit with a past date are view only |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC14, AC15 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. A Canceled Job with a Visit (Job screen › ⋯ › Cancel job); an Active Job with a Visit dated before today (made on an earlier day) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Canceled Job | No **Add visit** |
| 2 | Tap its Visit | Opens view only: no **Save**, no **Delete visit** |
| 3 | Open the Active Job, tap its past Visit | Opens view only: no **Save**, no **Delete visit** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Steps 1–2 passed on the iPhone; step 3 not run yet (needs a Visit dated before today: run on 2026-12-03); Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** the Job `Faucet test` with the Visit `Check review` was canceled (⋯ › Cancel job).
