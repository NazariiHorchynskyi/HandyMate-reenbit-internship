# TC-1.8-07: Without a connection, Save keeps what was typed and can be tried again

| Field | Value |
|---|---|
| **ID** | TC-1.8-07 |
| **Title** | Without a connection, Save keeps what was typed and can be tried again |
| **User story** | #41 · 1.8 Tax settings and time zone · task #44 |
| **Covers** | Test plan risk R4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Tax and time zone** |
| **Test data** | Tax name `Sales tax`; tax rate `6.5` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode | — |
| 2 | Enter the tax name and rate, tap **Save** | A red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the name and rate are still in the fields |
| 3 | Turn off airplane mode, tap **Try again** | "Saved." |
| 4 | Go back to **More**, open **Tax and time zone** again | Tax rate `6.5` % |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
