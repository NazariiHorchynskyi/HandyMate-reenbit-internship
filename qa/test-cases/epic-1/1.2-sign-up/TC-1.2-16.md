# TC-1.2-16: The sign-up form has visible labels, show/hide toggles on both password fields, large controls and a full-width button at the bottom

| Field | Value |
|---|---|
| **ID** | TC-1.2-16 |
| **Title** | The sign-up form has visible labels, show/hide toggles on both password fields, large controls and a full-width button at the bottom |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | AC "Given the form" (UX-DR6, UX-DR9, UX-DR47; M05 D6; M12 D1) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out; a new Safari private tab |
| **Test data** | Password `Plumber26`; no account is created |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the staging URL and go to **Sign up** | The sign-up form with Email, Password and Confirm password |
| 2 | Look at each field, then type in it | Each field has a visible label above it (Email, Password, Confirm password); the label stays visible while typing |
| 3 | Type `Plumber26` in Password and tap the eye icon on the right; tap it again. Repeat in Confirm password | The password becomes visible, then hidden again, in both fields |
| 4 | Look at the fields and **Create account** | The fields and the button are large and easy to tap with a finger; the button is full-width at the bottom |
| 5 | Tap Email so the keyboard opens | **Create account** stays visible above the keyboard or right after the keyboard closes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-13; QA-1 (Android) · 2026-11-14 |
