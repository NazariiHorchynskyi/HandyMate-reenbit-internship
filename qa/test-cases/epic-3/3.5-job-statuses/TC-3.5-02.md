# TC-3.5-02: "Cancel this job?" shows its text and buttons; Keep job changes nothing

| Field | Value |
|---|---|
| **ID** | TC-3.5-02 |
| **Title** | "Cancel this job?" shows its text and buttons; Keep job changes nothing |
| **User story** | 3.5 Job statuses · task #240 |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Repair porch steps` from TC-3.5-01 is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Cancel job** | The menu closes; a dialog opens: "Cancel this job?" and "Its estimate and invoice will be canceled too.", with **Keep job** (filled blue) first and **Cancel job** (white, red text and red border) |
| 2 | Tap **Keep job** | The dialog closes; the chip is still **Active**; **Add visit** is still shown |
| 3 | Tap **⋯** › **Cancel job** again; tap the dimmed screen outside the dialog | The dialog closes; nothing changes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
