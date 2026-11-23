# Test cases: Story 1.3 sign in and sign out

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story 1.3 has no issue of its own, so each case links the task issue that built the behaviour: #17 session token, #18 sign-in screen, #19 expired session, #21 sign out, #77 Provider data isolation.
- AC numbers follow the order of the criteria in `epics.md`: AC1 sign in, AC2 wrong email or password, AC3 token refresh, AC4 7 days without use, AC5 data isolation (automated by developers; TC-1.3-17 checks it by hand), AC6 sign out.
- Test accounts: create each once by signing up and finishing onboarding. A `qa+1@[domain]` is used by every case; B `qa+5@[domain]` only by TC-1.3-17. Both use the password `Plumber2026`. Real emails and passwords are kept outside the repository.
- Cases that need a developer to change data or settings on staging are not tested manually and are left to developers: the session ending after 7 days without use, and the lock after too many failed sign-ins.
- Changed by the client on 2026-11-12 and built in #97: a wrong password shows "Email or password is incorrect." (TC-1.3-03), and an unregistered email shows "We couldn't find an account with that email." (TC-1.3-04).
- Decision D-1 is closed by story 1.9: **Sign out** is on **More › Account**, not on **More** (TC-1.3-11 to 14, 16).
- **Run again after 1.4:** #90 rebuilt the **Sign in** page (card layout, new password field), so run TC-1.3-01, 02, 05 and 08 again.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.3-01](TC-1.3-01.md) | A registered user signs in with the right email and password | AC1 | High |
| [TC-1.3-02](TC-1.3-02.md) | The password can be shown and hidden with the eye icon | AC1 | Medium |
| [TC-1.3-03](TC-1.3-03.md) | Sign-in refuses a wrong password | AC2 · message changed by the client on 2026-11-12 | High |
| [TC-1.3-04](TC-1.3-04.md) | Sign-in with an unregistered email says the account doesn't exist | AC2 · changed by the client on 2026-11-12: tell the user the account doesn't exist | High |
| [TC-1.3-05](TC-1.3-05.md) | Sign-in refuses an email without a domain | AC1 (form rules from 1.3-T3) | Medium |
| [TC-1.3-06](TC-1.3-06.md) | The session goes on without a sign-in after the 1-hour access token expires | AC3 | High |
| [TC-1.3-07](TC-1.3-07.md) | A signed-in user who opens Sign in or Sign up is taken to Jobs | AC1 (guest guard from 1.3-T3) | Low |
| [TC-1.3-08](TC-1.3-08.md) | Sign-in refuses an empty password | AC1 (form rules from 1.3-T3) | Medium |
| [TC-1.3-09](TC-1.3-09.md) | Spaces before and after the email don't stop sign-in | AC1 | Low |
| [TC-1.3-10](TC-1.3-10.md) | A signed-out user who opens a saved link returns to that page after sign-in | AC4 (return address from 1.3-T4) | Medium |
| [TC-1.3-11](TC-1.3-11.md) | A signed-in user signs out from More › Account | AC6 · decision D-1 | High |
| [TC-1.3-12](TC-1.3-12.md) | Signing out in one tab signs out the other tab | AC6 | Medium |
| [TC-1.3-13](TC-1.3-13.md) | Sign out works without a connection | AC6 | Medium |
| [TC-1.3-14](TC-1.3-14.md) | After sign-out, the browser's Back doesn't show the app's data | AC6 · decision D-1 · test plan risk R1 | High |
| [TC-1.3-15](TC-1.3-15.md) | The user stays signed in after closing and reopening the browser | AC4 | High |
| [TC-1.3-16](TC-1.3-16.md) | Signing out on one phone leaves the other phone signed in | AC6 | High |
| [TC-1.3-17](TC-1.3-17.md) | User B can't open a Customer of user A from a link | AC5 · test plan risk R2 | High |
