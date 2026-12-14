# TC-4.12-01: The ⋯ menu of a Job whose Estimate is Approved or Rejected has no Delete job; there's no action to cancel an Estimate alone

| Field | Value |
|---|---|
| **ID** | TC-4.12-01 |
| **Title** | The ⋯ menu of a Job whose Estimate is Approved or Rejected has no Delete job; there's no action to cancel an Estimate alone |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC1, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs `Clean gutters` (Approved), `Install ceiling fan` (Rejected) and `Fix fence gate` (Pending) from the README |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Clean gutters`; tap **⋯** | The menu: `Clean gutters` on top, **Edit**, **Cancel job** and **Back to job**; no **Delete job** |
| 2 | Tap **Back to job**; open `Install ceiling fan`; tap **⋯** | The same menu with `Install ceiling fan` on top; no **Delete job** |
| 3 | Tap **Back to job**; tap the Estimate row | The Estimate screen has only **Revise**; nothing cancels the Estimate |
| 4 | Open `Fix fence gate` › the Estimate row; tap **Edit** | The form has **Delete**, **Cancel** and **Save**; no "Cancel estimate" anywhere on the screen or the form |
| 5 | Tap **Cancel**; tap **‹ Job**; tap **⋯** | The menu has **Delete job** (the Estimate is Pending, Story 3.6) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
