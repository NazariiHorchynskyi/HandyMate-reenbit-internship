# TC-1.2-17: Sign-up is refused when the Password and Confirm password entries differ

| Field | Value |
|---|---|
| **ID** | TC-1.2-17 |
| **Title** | Sign-up is refused when the Password and Confirm password entries differ |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC "the password and Confirm password entries differ" (M12 D1) |
| **Priority** | High |
| **Pre-conditions** | Signed out; a new Safari private tab; the test email isn't registered |
| **Test data** | Email `qa+0122@[domain]`; Password `Plumber26`; Confirm password `Plumber27`, then `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Sign up**, enter the email, `Plumber26` in Password and `Plumber27` in Confirm password, and tap **Create account** | No account is created. Under Confirm password: a red error with an icon "Passwords don't match."; the field has a red border |
| 2 | Change Confirm password to `Plumber26` and tap **Create account** | The account is created and the Jobs screen opens, so step 1 didn't create an account with this email |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-13; QA-1 (Android) · 2026-11-14 |
