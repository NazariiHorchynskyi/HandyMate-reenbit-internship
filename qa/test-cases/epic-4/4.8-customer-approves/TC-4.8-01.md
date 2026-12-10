# TC-4.8-01: Approve asks "Approve this estimate?" with the number, business name and total; Not yet changes nothing

| Field | Value |
|---|---|
| **ID** | TC-4.8-01 |
| **Title** | Approve asks "Approve this estimate?" with the number, business name and total; Not yet changes nothing |
| **User story** | 4.8 Customer approves the Estimate |
| **Covers** | AC1, AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix AC unit` for `QA Customer A` with the standard Estimate, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab, look at the bottom of the Estimate page | **Reject** (outlined) and **Approve** (filled blue) |
| 2 | Tap **Approve** | A pop-up "Approve this estimate?" with E-NNNN, `QA Handy Services` and $187.36; buttons **Yes, approve** and **Not yet** |
| 3 | Tap **Not yet** | The pop-up closes; the page still shows **Reject** and **Approve**, with no approval line |
| 4 | In the app, open Jobs › `Fix AC unit` | The Estimate row still shows the **Pending** label |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
