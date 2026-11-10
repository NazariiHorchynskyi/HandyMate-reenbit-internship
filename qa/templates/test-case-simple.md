# Test case

| Field | Value |
|---|---|
| **ID** | TC-[story]-[nn] (e.g. TC-1.2-01) |
| **Title** | [What is checked, in plain words. One line] |
| **User story** | [#issue · story number and name] |
| **Covers** | [Acceptance criterion it checks: AC1, AC2…] |
| **Priority** | High / Medium / Low |
| **Pre-conditions** | [State before step 1: signed in or not, which test account, which screen] |
| **Test data** | [Exact values to enter. Test accounts only, no real personal data] |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | [Action] | [What the user should see] |
| 2 | [Action] | [What the user should see] |
| 3 | [Action] | [What the user should see] |
| 4 | [Action] | [What the user should see] |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · [iPhone model], iOS [ ], Safari · [Android model], Android [ ], Chrome (both phones) |
| **Status** | Passed / Failed / Blocked / Not run. Passed only if it passes on both phones |
| **Bug ID** | [BUG-nnn or #issue, if failed. The actual result is described in the bug report] |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |

---

## Example 1: positive check

A positive check uses valid input and checks that the app does what it should.

| Field | Value |
|---|---|
| **ID** | TC-1.2-01 |
| **Title** | A new user signs up with a valid email and password |
| **User story** | #12 · 1.2 Sign up with email and password |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed out. Email `qa+0102@[test domain]` isn't registered |
| **Test data** | Email `qa+0102@[test domain]`; password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the staging URL and go to **Sign up** | Email and password fields with labels; **Create account** button |
| 2 | Enter the test email and password, tap **Create account** | Signed in; banner "Confirm your email to send documents." |
| 3 | Open the test inbox | The verification email arrives within 1 minute |
| 4 | Tap the link in the email | Email is confirmed; in the app the banner is gone |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build 0.1.23 · iPhone [model], iOS [version], Safari · Android [model], Android [version], Chrome |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-2 (Android) · 2026-11-04 |

---

## Example 2: negative check

A negative check uses wrong input, one wrong thing per case, and checks that the app refuses it: the right message, in the right place, and nothing saved. **Passed** means the app refused it correctly.

| Field | Value |
|---|---|
| **ID** | TC-1.2-07 |
| **Title** | Sign-up refuses an email without @ |
| **User story** | #12 · 1.2 Sign up with email and password |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Sign up** |
| **Test data** | Email `qa0107test.com` (no @); password `Plumber2026` (valid, so only the email is wrong) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, tap **Create account** | No account is created; you stay on Sign up |
| 2 | Look under the email field | The error "[exact text from the design]" shows under the email field; the field is marked red |
| 3 | Look at where the cursor is | The cursor is in the email field |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build 0.1.23 · iPhone [model], iOS [version], Safari · Android [model], Android [version], Chrome |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-2 (Android) · 2026-11-04 |
