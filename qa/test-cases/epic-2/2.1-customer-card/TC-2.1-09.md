# TC-2.1-09: Without a connection, Save keeps what was typed and can be tried again

| Field | Value |
|---|---|
| **ID** | TC-2.1-09 |
| **Title** | Without a connection, Save keeps what was typed and can be tried again |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #117 |
| **Covers** | AC7 · test plan risk R4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on the card of `José Test` |
| **Test data** | New phone `(512) 555-0150` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Edit**, tap **+ Add phone**, enter the new phone | — |
| 2 | Turn on airplane mode, tap **Save** | A red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the form stays open with the new phone |
| 3 | Turn off airplane mode, tap **Try again** | "Saved."; the card shows the new phone |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
