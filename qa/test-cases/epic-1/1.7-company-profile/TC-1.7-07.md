# TC-1.7-07: Without a connection, Save keeps what was typed and can be tried again

| Field | Value |
|---|---|
| **ID** | TC-1.7-07 |
| **Title** | Without a connection, Save keeps what was typed and can be tried again |
| **User story** | #34 · 1.7 Edit the Company profile · task #39 |
| **Covers** | AC9 · test plan risk R4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Company profile** |
| **Test data** | Address `200 Oak Ave, Austin, TX 78702` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode | — |
| 2 | Enter the address, tap **Save** | A red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the address is still in the field |
| 3 | Turn off airplane mode, tap **Try again** | "Saved."; the preview shows the new address |
| 4 | Go back to **More**, open **Company profile** again | The new address is there |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
