# TC-2.3-08: Without a connection, Restore shows a message and can be tried again

| Field | Value |
|---|---|
| **ID** | TC-2.3-08 |
| **Title** | Without a connection, Restore shows a message and can be tried again |
| **User story** | 2.3 Delete or archive a Customer · task #124 |
| **Covers** | AC5 · test plan risk R4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on the card of an archived Customer (for example `Test Archive One`) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode, tap **Restore** | A red banner "Couldn't save. Check your signal and try again." with **Try again**; the Customer stays archived |
| 2 | Turn off airplane mode, tap **Try again** | "Test Archive One restored."; the banner goes; **Edit** appears |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
