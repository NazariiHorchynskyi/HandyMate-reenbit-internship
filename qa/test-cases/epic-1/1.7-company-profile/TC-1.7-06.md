# TC-1.7-06: A JPG or PNG logo can be added, replaced and removed

| Field | Value |
|---|---|
| **ID** | TC-1.7-06 |
| **Title** | A JPG or PNG logo can be added, replaced and removed |
| **User story** | #34 · 1.7 Edit the Company profile · task #37, #39 |
| **Covers** | AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Company profile**, with the business name `Test Plumbing` saved and no logo. The test files are on the phone |
| **Test data** | A small JPG; a small PNG; a photo taken with the phone's camera (over 1 MB); a PDF |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the preview | The initials `TP` instead of a logo |
| 2 | Tap **Upload logo**, choose the PDF | "Use a JPG or PNG image." under **Logo**; no logo is added |
| 3 | Tap **Upload logo**, choose the JPG, tap **Save** | "Saved."; the logo shows on the screen and in the preview instead of `TP` |
| 4 | Tap **Replace logo**, choose the PNG, tap **Save** | "Saved."; the PNG shows in both places |
| 5 | Tap **Replace logo**, choose the camera photo, tap **Save** | The app shrinks the photo itself: "Saved."; the photo shows, the right way up |
| 6 | Tap **Remove logo**, tap **Save** | "Saved."; the preview shows `TP` again |
| 7 | Go back to **More**, open **Company profile** again | No logo; **Upload logo** is shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed on the retest after the fix of BUG-002. The first run on 2026-11-23 failed at step 3: the logo disappeared after **Save**, and steps 4–7 were blocked |
| **Bug ID** | [BUG-002](../../../bugs/epic-1/1.7-company-profile/BUG-002.md) (on GitHub: #191) |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23; retest 2026-11-24 |
