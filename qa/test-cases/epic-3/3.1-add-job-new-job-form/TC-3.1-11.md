# TC-3.1-11: Without a connection, Save keeps what was typed and Try again saves it

| Field | Value |
|---|---|
| **ID** | TC-3.1-11 |
| **Title** | Without a connection, Save keeps what was typed and Try again saves it |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC14 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | **Customer A** · Job description `Offline test` · one Visit tomorrow |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Fill in the Customer, the Job description and one Visit | — |
| 2 | Turn on airplane mode, tap **Save** | "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; everything typed is still on the form |
| 3 | Turn airplane mode off, tap **Try again** | Saved; the Job screen of `Offline test` opens |
| 4 | Open **Jobs** | Only one Job `Offline test`, not two |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
