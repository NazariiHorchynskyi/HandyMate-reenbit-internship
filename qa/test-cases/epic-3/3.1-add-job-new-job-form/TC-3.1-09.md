# TC-3.1-09: Unsaved changes ask "Discard changes?"; Keep editing keeps everything, Discard creates nothing

| Field | Value |
|---|---|
| **ID** | TC-3.1-09 |
| **Title** | Unsaved changes ask "Discard changes?"; Keep editing keeps everything, Discard creates nothing |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC12 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | New customer: `Test Discard Customer`, email `qa+discard@[domain]` · Job description `Discard test` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `Discard test` in Job description, tap ✕ | "Discard changes?" with **Keep editing** (blue) and **Discard** (white, red text and border) |
| 2 | Tap **Keep editing** | Back on the form; `Discard test` is still there |
| 3 | Tap **Cancel** | "Discard changes?" again |
| 4 | Tap **Keep editing**; tap the Customer row, **New customer**, enter `Test Discard Customer`, `qa+discard@[domain]`, **Save** | The form comes back with `Test Discard Customer` chosen and `Discard test` kept |
| 5 | Tap ✕, then **Discard** | The form closes |
| 6 | Open **Jobs**, then **Customers** | No Job `Discard test`; `Test Discard Customer` is in Customers |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** the new Customer was `Test Discard Customer` with the email `discard@example.com`.
