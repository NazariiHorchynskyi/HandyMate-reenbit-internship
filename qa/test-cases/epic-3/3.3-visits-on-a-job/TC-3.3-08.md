# TC-3.3-08: Saving a Visit on the Job screen: without a signal keeps what was typed with Try again; changed on another device shows Reload

| Field | Value |
|---|---|
| **ID** | TC-3.3-08 |
| **Title** | Saving a Visit on the Job screen: without a signal keeps what was typed with Try again; changed on another device shows Reload |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC17, AC18 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. An Active Job with fewer than 5 Visits open in Safari, and the same Job in a second browser (or a private tab) |
| **Test data** | Tomorrow 3:00 PM–4:00 PM `Offline visit` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | **Add visit**, the test data; airplane mode on; **Save** | "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the fields keep the data |
| 2 | Airplane mode off, **Try again** | Saved, once |
| 3 | Open the same Visit in both browsers; in the second change the purpose to `Changed there`, **Save** | Saved |
| 4 | In Safari change the purpose to `Changed here`, **Save** | "This was changed on another device. Reload to see the latest." with **Reload** |
| 5 | Tap **Reload** | The Visit shows `Changed there` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** steps 3–6 in Safari and a Safari private tab, both signed in as `qa+mi1@[domain]`.
