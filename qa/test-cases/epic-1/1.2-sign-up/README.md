# Test cases: Story 1.2 sign up

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue: #10 · 1.2 Sign up with email and password.
- Test emails: `qa+NNNN@[domain]`, a new number for every run (all arrive in one Gmail inbox).
- Email used for testing: one Gmail inbox `qa@[domain]`, opened in the iPhone **Mail** app and in the **Gmail** app (iPhone and Android). Outlook and iCloud inboxes (test plan R3) are not tested for this story.
- Bug found: [BUG-005](../../../bugs/epic-1/1.2-sign-up/BUG-005.md), the verification email arrives in Spam.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-1.2-01](TC-1.2-01.md) | A new user signs up with a valid email and password | AC1 | High |
| [TC-1.2-02](TC-1.2-02.md) | The link in the verification email confirms the email and removes the banner | AC5 | High |
| [TC-1.2-03](TC-1.2-03.md) | Sign-up refuses a password with 7 characters | AC2 | High |
| [TC-1.2-04](TC-1.2-04.md) | Sign-up refuses a password without a capital letter | AC2 | High |
| [TC-1.2-05](TC-1.2-05.md) | Sign-up refuses a password without a digit | AC2 | High |
| [TC-1.2-06](TC-1.2-06.md) | Sign-up accepts a password with a special character | AC1 (1.2-T1: special characters are allowed but not required) | Medium |
| [TC-1.2-07](TC-1.2-07.md) | Sign-up with an email that already has an account is refused without saying the account exists | AC3 | High |
| [TC-1.2-08](TC-1.2-08.md) | Sign-up refuses an email in the wrong format | AC1 (a valid email is required); test plan §3.3 equivalence partitioning: email without @, email without a domain | Medium |
| [TC-1.2-09](TC-1.2-09.md) | Sign-up refuses an empty form | AC2; test plan §3.3 equivalence partitioning: empty email | Medium |
| [TC-1.2-10](TC-1.2-10.md) | A second tap on Create account while the first is processing doesn't create a second account | AC1 (one account is created) | Medium |
| [TC-1.2-11](TC-1.2-11.md) | The "Confirm your email" banner shows until the email is confirmed and can't be dismissed | AC5 (1.2-T4: one sentence, at most one button, can't be dismissed while the problem lasts) | High |
| [TC-1.2-12](TC-1.2-12.md) | Resend confirmation sends a new email whose link confirms the email | AC5 (1.2-T3: resending the confirmation) | High |
| [TC-1.2-13](TC-1.2-13.md) | Opening the verification link a second time shows a plain message and keeps the email confirmed | AC5; test plan §3.2 (error screens show a plain message, never technical text) | Medium |
| [TC-1.2-14](TC-1.2-14.md) | An expired verification link doesn't confirm the email and points to Resend confirmation | AC6 (1.2-T3: the link expires after 60 minutes) | High |
| [TC-1.2-15](TC-1.2-15.md) | A tampered verification link doesn't confirm the email and shows a plain message | AC6 (an invalid link doesn't verify the email); test plan §3.2 (error screens show a plain message, never technical text) | High |
| [TC-1.2-16](TC-1.2-16.md) | The sign-up form has visible labels, show/hide toggles on both password fields, large controls and a full-width button at the bottom | AC "Given the form" (UX-DR6, UX-DR9, UX-DR47; M05 D6; M12 D1) | Medium |
| [TC-1.2-17](TC-1.2-17.md) | Sign-up is refused when the Password and Confirm password entries differ | AC "the password and Confirm password entries differ" (M12 D1) | High |
| [TC-1.2-18](TC-1.2-18.md) | After sign-in, the bottom bar shows Jobs and More, and More opens an empty screen titled "More" | 1.2-T7 (navigation shows only screens that exist; the More screen has the title "More" and an empty list) | Medium |

## Test run notes

All cases pass on both phones. Details of each run:

- **TC-1.2-01:** Passed on iPhone. Passed on Android (`qa+0124@[domain]`, three fields incl. Confirm password; the email arrived in Gmail Spam). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0136@[domain]`, `Plumber2026`): Passed; the email arrived in the Inbox (Mail app), not in Junk
- **TC-1.2-02:** Passed on iPhone from the Mail app. iPhone Gmail app: Blocked, the link in a Spam email can't be tapped. Passed on Android from the Gmail app (`qa+0124@[domain]`): the email is in Spam, but its **Confirm email** link can be tapped; the page opened inside Gmail, **Continue** led to Jobs without the banner. Retest on 2026-11-23 in the iPhone **Gmail app** (`qa+0136@[domain]`, email from 15:28): the email arrived in the Inbox, the link opened "Your email is confirmed" — Passed. The Blocked result is resolved
- **TC-1.2-03:** Passed on iPhone. Passed on Android (`qa+0126@[domain]`, the same password in Confirm password). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0137@[domain]`, `Plumb1A`): Passed
- **TC-1.2-04:** Passed on iPhone. Passed on Android (`qa+0126@[domain]`, the same password in Confirm password). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0137@[domain]`, `plumber2026`): Passed
- **TC-1.2-05:** Passed on iPhone. Passed on Android (`qa+0126@[domain]`, the same password in Confirm password). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0137@[domain]`, `Plumbers`): Passed
- **TC-1.2-06:** Passed on iPhone with both passwords. Passed on Android (`qa+0129@[domain]` with `Plumber26!`, `qa+0130@[domain]` with `Pl#mber26`). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0138@[domain]` with `Plumber2026!`, `qa+0139@[domain]` with `Pl#mber2026`): Passed
- **TC-1.2-07:** Passed on iPhone. Passed on Android (`qa+0120@[domain]`, an existing account). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0136@[domain]`, an existing account, `Plumber2026`): Passed
- **TC-1.2-08:** Passed on iPhone with both emails. Passed on Android (`qa+0127[domain]` and `qa+0127@`). Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0140[domain]` (no @) and `qa+0140@` (no domain), password `Plumber26`): Passed
- **TC-1.2-09:** Passed on iPhone. Passed on Android (all three fields empty; no error shows under the empty Confirm password). Re-run on iPhone on 2026-11-23 with Confirm password (all three fields empty; the email error and three password errors show; no error shows under the empty Confirm password, the same as on Android): Passed
- **TC-1.2-10:** Passed on iPhone. Passed on Android (`qa+0133@[domain]`; one email). Note: Safari treats the second quick tap as a double-tap zoom, so the screen zooms in. Re-run on iPhone on 2026-11-23 with Confirm password (`qa+0141@[domain]`, `Plumber2026`; one email at 16:15, in the Inbox; Safari again zooms in on the second quick tap): Passed
- **TC-1.2-11:** Passed on iPhone. Passed on Android (`qa+0133@[domain]`)
- **TC-1.2-12:** Passed on iPhone. Passed on Android (`qa+0133@[domain]`; two emails, the new link confirmed the email; Continue led straight to Jobs without Sign in. Note: after Resend confirmation no spinner and no message, the same screen stays). Note: after **Resend confirmation** no message confirms that the email was sent; an AC update is proposed: [AC updates](../../ac-updates-story-1.2.md)
- **TC-1.2-13:** Passed on iPhone. Passed on Android (`qa+0133@[domain]`, link from the Gmail app; "Your email is confirmed" again)
- **TC-1.2-14:** Passed on iPhone. Android not run. Note: the expired-link page has no **Resend confirmation** button, only **Continue**, although 1.2-T3 requires it. The developers will add it. Retest after the fix. Retest on 2026-11-23 after the fix (PR #143), account `qa+0135@[domain]`, email from 14:38 opened after 15:40: Passed on iPhone (Mail app) and on Android (Gmail app). Both phones show "This link doesn't work" with **Resend confirmation**; after the tap: "If your email needs confirming, we've sent a new link."; the new emails arrived in the Inbox within 1 minute (15:45, 15:53); the newest link confirmed the email ("Your email is confirmed"). Note: the message still says "Continue to the app and use Resend confirmation", although the button is now on this page
- **TC-1.2-15:** Passed on iPhone. Passed on Android (`qa+0134@[domain]`; link copied with a long press in the Gmail app, no page preview). Note: with link previews on, touching and holding **Confirm email** in the Mail app opens a page preview, and the preview itself confirms the email (seen with `qa+0116@[domain]`, 19:11). Opening the link confirms the email without a tap on the page; to discuss with the developers
- **TC-1.2-16:** Passed on iPhone. Passed on Android. Note: exact sizes (controls 56 px tall, tap targets at least 48 × 48 px) can't be measured on the phone; check them on a computer with the browser's developer tools
- **TC-1.2-17:** Passed on iPhone. Passed on Android (`qa+0125@[domain]`)
- **TC-1.2-18:** Passed on iPhone. Passed on Android (`qa+0133@[domain]`; Back = the Android system Back button)
