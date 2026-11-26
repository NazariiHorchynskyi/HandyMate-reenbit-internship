# TC-2.4-12: Without a connection, Save keeps what was typed, and Try again saves it

| Field | Value |
|---|---|
| **ID** | TC-2.4-12 |
| **Title** | Without a connection, Save keeps what was typed, and Try again saves it |
| **User story** | 2.4 My Items: manage catalog items · task #163 |
| **Covers** | AC13 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **My Items**. iPhone: `AC repair` $150.00; Android: `Water heater` $1,300.00 |
| **Test data** | iPhone: price `155` · Android: price `1350` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the item; change the price | The new price is in the field |
| 2 | Turn on Airplane mode; tap **Save** | The form stays open; at the top a red banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again**; the new price is still in the field |
| 3 | Turn off Airplane mode; wait for the signal; tap **Try again** | The form closes; the list shows the new price ($155.00 · $1,350.00) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
