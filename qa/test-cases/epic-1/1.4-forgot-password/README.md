# Test cases: Story 1.4 reset a forgotten password

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story 1.4 is #22. Each case also links the task that built the behaviour:
  - #23 1.4-T1 password reset endpoints and "Forgot password";
  - #24 1.4-T2 password recovery screens;
  - #90 1.4-T4 signed-out pages in the card layout (TC-1.4-07);
  - from other tasks: #92 "Your password was changed" email, #97 "We couldn't find an account with that email.", #98 Confirm password.
- AC numbers follow the order of the criteria in `epics.md`: AC1 reset email for a registered email, AC2 no account, AC3 new password from the link, AC4 passwords don't match, AC5 expired or used link.
- **Test accounts.** A `qa+1@[domain]`, email confirmed. B `qa+2@[domain]`, email never confirmed (TC-1.4-09). C `qa+3@[domain]`, used only by TC-1.4-10. Every account starts with the password `Plumber2026`.
- **Cases 04, 05, 06, 08, 09 and 11 change the password.** Write down the new one: the next case starts from the current password.
- **Request a fresh link right before each case.** A saved password, or a Resend of the confirmation email, cancels every open reset link of that account.
- **One reset email per address per minute.** A second request inside that minute shows "Check your email" but sends nothing. This isn't a bug: wait a minute between requests for the same email.
- **TC-1.4-08:** AC3 says other devices are signed out immediately. The design note of #23 (risk 2) says the other phone can keep working for up to 1 hour, until its access token expires. If phone 2 doesn't go to **Sign in** at once, file a bug against AC3.
- **"We've sent a link to reset your password."** on "Check your email" is the developers' proposal (design note of #97, question 1) until the BA confirms it.
- **Not tested manually:** the limit of 10 reset requests per 15 minutes from one network (left to developers); large text and 200% zoom (checked in every story by the test plan's checklist, §3.2); the card look of the signed-out pages; the phone's password suggestions on Sign in and Sign up.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.4-01](TC-1.4-01.md) | A registered email gets the reset email | AC1 | High |
| [TC-1.4-02](TC-1.4-02.md) | An email with no account is told so, and no email is sent | AC2 · changed by the client on 2026-11-12 | High |
| [TC-1.4-03](TC-1.4-03.md) | Forgot password refuses an empty or malformed email | AC1 (form rules from #24) | Medium |
| [TC-1.4-04](TC-1.4-04.md) | A new password from the link works, the "password changed" email arrives, and the link can't be used again | AC3, AC5 | High |
| [TC-1.4-05](TC-1.4-05.md) | A new password that breaks a rule isn't saved | AC3 · password rules (C-1) | High |
| [TC-1.4-06](TC-1.4-06.md) | Different entries in New password and Confirm password aren't saved | AC4 | High |
| [TC-1.4-07](TC-1.4-07.md) | The eye icon shows and hides each password field on its own | AC3 · #90 | Medium |
| [TC-1.4-08](TC-1.4-08.md) | After a reset, the other phone is signed out | AC3 · D-5 | High |
| [TC-1.4-09](TC-1.4-09.md) | A reset confirms an email that wasn't confirmed yet | AC3 · D-5 | Medium |
| [TC-1.4-10](TC-1.4-10.md) | A reset link older than 60 minutes says it has expired | AC5 | Medium |
| [TC-1.4-11](TC-1.4-11.md) | Saving a password from one link makes an earlier link stop working | AC5 · D-4 | Medium |
