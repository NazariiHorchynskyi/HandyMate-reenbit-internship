# Test cases: Story 1.9 account: change password

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the task that built the behaviour: #46 1.9-T1 password change in Account settings (design note `docs/design/epic1/story9/design-note-change-password.md`).
- AC numbers follow the order of the criteria in `epics.md`: AC1 the three fields, the rules and the eye icon; AC2 the errors; AC3 "Saved.", this device stays signed in, other devices are signed out; AC4 no way to change the sign-in email.
- **Test account:** A `qa+1@[domain]`, starting password `Plumber2026`. **Cases 01, 03 and 04 change the password.** Write down the new one: the next case starts from the current password.
- **The new password rules show one message per broken rule** ("Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9)."), as on Sign up and Set a new password. AC2 says one text, "At least 8 characters, with a capital letter and a digit."; that text is the hint under **New password**. The BA should align AC2.
- **Not tested here:** other devices being signed out and the "Your password was changed" email after a change (AC3). They work the same way as after a reset and are checked by TC-1.4-08 and TC-1.4-04.
- **Sign out** on this screen is tested in [1.3](../1.3-sign-in-sign-out/) (TC-1.3-11 to 14, 16).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.9-01](TC-1.9-01.md) | The password is changed on Account, and the user stays signed in | AC1, AC3, AC4 | High |
| [TC-1.9-02](TC-1.9-02.md) | A wrong or empty current password isn't accepted | AC2 | High |
| [TC-1.9-03](TC-1.9-03.md) | A new password that breaks a rule isn't saved | AC1, AC2 | High |
| [TC-1.9-04](TC-1.9-04.md) | Different entries in New password and Confirm new password aren't saved | AC2 | High |
| [TC-1.9-05](TC-1.9-05.md) | The new password can't be the same as the current one | AC1, AC2 | Medium |
| [TC-1.9-06](TC-1.9-06.md) | The eye icon shows and hides each password field on its own | AC1 | Medium |
