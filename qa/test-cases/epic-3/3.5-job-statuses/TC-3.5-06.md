# TC-3.5-06: Without a connection, Cancel job and Move to Active keep the status and show "Couldn't save…" with Try again

| Field | Value |
|---|---|
| **ID** | TC-3.5-06 |
| **Title** | Without a connection, Cancel job and Move to Active keep the status and show "Couldn't save…" with Try again |
| **User story** | 3.5 Job statuses · task #240 |
| **Covers** | AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Repair porch steps` is open and fully loaded |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode. Tap **⋯** › **Cancel job**, then **Cancel job** in the dialog | The dialog closes; a red banner above the Job card: "Couldn't save. Check your signal and try again." with **Try again**; the chip is still **Active** |
| 2 | Turn off airplane mode, wait for the signal, tap **Try again** | No dialog this time; the banner goes; the chip says **Canceled** |
| 3 | Turn on airplane mode. Tap **⋯** › **Move to Active** | The red banner with **Try again** shows; the chip is still **Canceled** |
| 4 | Turn off airplane mode, wait for the signal, tap **Try again** | The banner goes; the chip says **Active** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
