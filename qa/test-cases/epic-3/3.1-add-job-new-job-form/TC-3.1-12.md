# TC-3.1-12: Another Provider can't open the Job

| Field | Value |
|---|---|
| **ID** | TC-3.1-12 |
| **Title** | Another Provider can't open the Job |
| **User story** | #205 · 3.1 Add job & New Job form · task #212 |
| **Covers** | AC15 |
| **Priority** | High |
| **Pre-conditions** | Job `Kitchen faucet replacement` saved by `qa+mi1@[domain]` (TC-3.1-08); its Job screen URL copied |
| **Test data** | Second account `qa+N@[domain]` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Sign out, sign in as `qa+N@[domain]` | Signed in |
| 2 | Open the copied Job screen URL | The Job isn't shown: a not-found screen ("This job no longer exists.") instead of `Kitchen faucet replacement` |
| 3 | Open **Customers** | Customer A and the other Customers of `qa+mi1@[domain]` aren't there |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** the second account was `qa+0107@[domain]`; the Job URL showed "This job no longer exists." with **Back to jobs**.
