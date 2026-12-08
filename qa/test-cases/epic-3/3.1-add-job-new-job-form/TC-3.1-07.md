# TC-3.1-07: Job description is one line of up to 100 characters, trimmed, checked on Save

| Field | Value |
|---|---|
| **ID** | TC-3.1-07 |
| **Title** | Job description is one line of up to 100 characters, trimmed, checked on Save |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC7, AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, choose **Customer A**, one Visit added |
| **Test data** | `  Kitchen faucet  ` (2 spaces before and after) · a 101-character text |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap Job description, type `Kitchen`, press Enter, type ` faucet` | No new line: the text stays on one line |
| 2 | Clear it, type `  Kitchen faucet  `, tap **Save** | Saved; the Job screen shows `Kitchen faucet` without the spaces |
| 3 | **Add job** again with the same Customer and a Visit; paste the 101-character text into Job description | All 101 characters are there: typing isn't cut off |
| 4 | Tap **Save** | "This is too long. Please shorten it." under Job description; nothing is saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run with Customer C. In step 2 the Job was saved as `Kitchen faucet.`: the dot comes from the iPhone's **"." Shortcut** (two spaces turn into ". "), which was on; the spaces before and after were trimmed. Not rerun with the shortcut off.
