# TC-3.3-04: On the New job form the Visit sheet replaces the form in the same sheet; past days can't be chosen; Save and Cancel bring the form back with everything kept

| Field | Value |
|---|---|
| **ID** | TC-3.3-04 |
| **Title** | On the New job form the Visit sheet replaces the form in the same sheet; past days can't be chosen; Save and Cancel bring the form back with everything kept |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC4, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, choose Customer A, Job description `Visit sheet test` |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add visit** | The Add visit content replaces the New job form in the same sheet: no second sheet on top |
| 2 | Tap Date | Past days are inactive in the date picker |
| 3 | Fill tomorrow 9:00 AM–10:00 AM `Look`, **Save** | The New job form comes back with Customer, Address and `Visit sheet test` kept; the Visit is in the list; no message |
| 4 | Tap **Add visit**, then **Cancel** | The New job form comes back with everything kept |
| 5 | Close the form (✕, **Discard**) | Nothing is saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Failed on the iPhone (step 2); Android not run |
| **Bug ID** | [BUG-014](../../../bugs/epic-3/3.3-visits-on-a-job/BUG-014.md) (#396) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** step 2: past days are active in the iOS calendar; Dec 1 could be chosen and only **Save** said "Choose today or a later date." (BUG-014). Step 3 used Dec 6.
