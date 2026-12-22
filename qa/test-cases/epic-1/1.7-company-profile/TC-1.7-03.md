# TC-1.7-03: One or two phones; the first phone can't be left empty

| Field | Value |
|---|---|
| **ID** | TC-1.7-03 |
| **Title** | One or two phones; the first phone can't be left empty |
| **User story** | #34 · 1.7 Edit the Company profile · task #39 |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Company profile**, with one phone `(512) 555-0147` saved |
| **Test data** | Second phone `(512) 555-0199`; 9 digits `512555014` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **+ Add phone** | A **Second phone** field opens with **Remove**; **+ Add phone** is gone, so no third phone can be added |
| 2 | Enter the second phone, tap **Save** | "Saved."; the preview shows both phones |
| 3 | Tap **Remove** on **Second phone**, tap **Save** | "Saved."; the preview shows one phone; **+ Add phone** is back |
| 4 | Look at **Phone** | It has no **Remove** |
| 5 | Clear **Phone**, tap **Save** | "Add your phone number." under the field; no "Saved." |
| 6 | Enter `512555014`, tap **Save** | "Enter a valid US phone number." under the field; no "Saved." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
