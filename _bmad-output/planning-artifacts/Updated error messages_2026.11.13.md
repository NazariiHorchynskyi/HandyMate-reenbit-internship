# AC changes: Story 1.2 Sign up with email and password

To update in `epics.md` and on the board (story #10, task 1.2-T1).

## 1. AC2: password error text

**Why:** AC2 has one general error. The app shows a separate, clearer error for each broken rule, and the general text stays as a hint under the field. Not a bug: AC2 is updated to match the app.

**New AC2:**

> **Given** I enter a password shorter than 8 characters, or without a capital letter or a digit
> **When** I tap **Create account**
> **Then** no account is created, and for each broken rule an error is shown in words under the password field, with an icon and colour: "Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9)."
> **And** when several rules are broken, all their errors are shown, one per line
> **And** the hint "At least 8 characters, with a capital letter and a digit." stays under the field
> **And** focus moves to the first field with an error

## 2. AC3 and task 1.2-T1: email already used

**Why:**
- AC3 doesn't give the message ("the developers choose"), so it can't be checked. The exact text the app shows is added.
- Task 1.2-T1 expects "Incorrect email or password". That is the sign-in error (Story 1.3): on sign-up the password isn't compared with anything, so it doesn't fit here.

**New AC3:**

> **Given** I sign up with an email that already has an account
> **When** I tap **Create account**
> **Then** no account is created, and the error "We couldn't create an account. If this is your email, sign in or reset your password." is shown under the Email field, with an icon and colour
> **And** the message doesn't say outright that the account exists

**New task 1.2-T1:** An email already in use returns a field error: "We couldn't create an account. If this is your email, sign in or reset your password."
