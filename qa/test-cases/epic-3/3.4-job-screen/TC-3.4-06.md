# TC-3.4-06: Without a connection the Job screen shows "Couldn't load…" with Try again

| Field | Value |
|---|---|
| **ID** | TC-3.4-06 |
| **Title** | Without a connection the Job screen shows "Couldn't load…" with Try again |
| **User story** | 3.4 The Job screen · task #232 |
| **Covers** | — (design note of #232: the loading and error states) |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The address of the Job `Trim the hedges` from TC-3.4-05 is copied |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode. Open the copied address in a new tab | The header "‹ Jobs" and "Job"; grey placeholder lines while it tries, then "Couldn't load. Check your signal and try again." with **Try again**; no Job data |
| 2 | Tap **Try again** with airplane mode still on | The same message again |
| 3 | Turn off airplane mode, wait for the signal, tap **Try again** | The Job `Trim the hedges` shows with its Customer and Visit |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
