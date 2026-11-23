# TC-1.7-05: The company email is pre-filled from sign-up and can be changed or cleared

| Field | Value |
|---|---|
| **ID** | TC-1.7-05 |
| **Title** | The company email is pre-filled from sign-up and can be changed or cleared |
| **User story** | #34 · 1.7 Edit the Company profile · task #102 |
| **Covers** | AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in with a new account `qa+cp5@[domain]` that has finished onboarding and never opened Company profile |
| **Test data** | Other email `qa+invoices@[domain]`; invalid `qa+invoices@` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **More › Company profile** | **Company email** shows `qa+cp5@[domain]`, the email used to sign up |
| 2 | Enter the invalid email, tap **Save** | "Enter an email like name@example.com." under the field; no "Saved." |
| 3 | Enter the other email, tap **Save** | "Saved."; the preview shows `qa+invoices@[domain]` |
| 4 | Clear **Company email**, tap **Save** | "Saved."; the preview has no email line |
| 5 | Go back to **More**, open **Company profile** again | **Company email** is still empty; it isn't filled in again |
| 6 | Sign out and sign in with `qa+cp5@[domain]` | Sign-in works: the company email doesn't change the sign-in email |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
