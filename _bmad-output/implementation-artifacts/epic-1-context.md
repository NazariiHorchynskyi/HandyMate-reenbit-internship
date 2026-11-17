# Epic 1 Context: Account, onboarding and Company profile

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A solo Provider can sign up on their phone, verify their email, enter just a business name and phone, and manage their Company profile, Tax settings, time zone and password, all inside an app shell with four-tab navigation and the agreed visual system. This is the foundation every later epic builds on: the deployed project skeleton, accounts and sessions, per-Provider data isolation, and the shared UI states. The Company profile later fills the header of every Estimate and Invoice, and Tax settings pre-fill every new Document.

## Stories

- Story 1.1: Project skeleton with the visual system, deployed
- Story 1.2: Sign up with email and password
- Story 1.3: Sign in, sign out and session handling
- Story 1.4: Reset a forgotten password
- Story 1.5: Minimal onboarding: business name and phone
- Story 1.6: App shell: navigation, header and More menu
- Story 1.7: Edit the Company profile
- Story 1.8: Tax settings and time zone
- Story 1.9: Account: change password

## Requirements & Constraints

- **Auth:** email and password only (no social or phone sign-in). Password: at least 8 characters, at least one capital letter (A–Z) and one digit; special characters allowed. Every password field has a show/hide toggle. Sign-up and reset ask for the password twice (Confirm password); a mismatch shows "Passwords don't match." Changing the account email is out of scope.
- **Password errors on sign-up:** one error per broken rule, all shown, one per line: "Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9).". The hint "At least 8 characters, with a capital letter and a digit." stays under the field. Focus moves to the first field with an error.
- **Account existence is disclosed on purpose** (the client's decision; this replaces the earlier "never reveal" rule): Sign in or Forgot password with an unknown email shows "We couldn't find an account with that email." (Forgot password adds a Create an account link and sends no email). A wrong password shows "Email or password is incorrect.". Sign-up with a used email shows "We couldn't create an account. If this is your email, sign in or reset your password." under Email. No other message reveals system details, and each says what to do next.
- **Links:** the email verification link expires within 5–60 minutes (developers choose) and can be resent. The reset link lasts 60 minutes and works once; an expired or used one shows "This link has expired. Request a new one." No Document can be sent until the email is verified (info banner "Confirm your email to send documents." with Resend confirmation).
- **Sessions:** access token 1 hour, refreshed silently. Refresh token 7 days, renewed with each refresh, and earlier refresh tokens are revoked. After 7 days idle: sign-in with "Please sign in again. Your drafts are saved." then back to the same screen. Sign out ends the session on this device and in all its tabs, revokes that sign-in's refresh tokens, and leaves other devices signed in. A password reset signs the Provider in on this device, ends other sessions, marks the email verified and sends a "password changed" email.
- **Change password:** current, new and new again. The new one must differ from the current one. The Provider stays signed in, and "Saved." is shown.
- **Isolation:** every request is checked against the signed-in Provider. Another Provider's record returns not-found. An automated test must prove this.
- **Onboarding:** one screen with business name and phone (phone required) and Skip for now. Tax starts at 0%. The account reports "not ready to send" until it has both a business name and a phone.
- **Company profile:** business name (required, max 30; Latin letters, digits, spaces and . , ' " & / ( ) ! -); one or two phones (at least one, exactly 10 digits, no +1); address (optional, max 100, same characters as the name); email (optional, pre-filled with the sign-up email, editable or clearable); logo (optional JPG or PNG, up to 1 MB; otherwise refused with the reason in words). There is no license number. Without a logo, the business initials are shown.
- **Tax settings:** name (max 30; Latin letters, spaces and - . , ' & / ( ); no digits) and rate (0–100%, up to 3 decimals, shown without extra zeros; a keystroke that would break either limit is ignored). Both are required to save. 0% clears and locks the name. Tax is added on top, with no "deducted" option. Until saved, no tax is applied to new Documents.
- **Time zone:** detected once from the phone settings at first sign-in (no location permission) and not changed by travel. Outside the U.S. it defaults to Eastern Time with "Eastern Time is set by default. Please select the correct Time zone in Settings." The Provider can edit it. Event times are stored in UTC and shown in this zone with DST handled. A change leaves existing Visits and sent Document dates unchanged. The zone name appears only on this screen.
- **Snapshots:** profile and tax changes apply only to unsent and new Documents. Sent Versions keep their details.
- **Cross-cutting:** English (US) only; HTTPS only; passwords stored as salted hashes; screens work from 360 px wide, at 200% zoom and with large text; 99.5% monthly uptime (maintenance 1–5 AM US Eastern); sized for at least 1,500 paying Providers in year one. A failed save keeps the input and shows "Couldn't save. Check your signal and try again. Nothing you typed is lost." with Try again. A concurrent edit is refused with "This was changed on another device. Reload to see the latest." and Reload. Sign-up and Customer pages have placeholder links for the privacy policy and terms.

## Technical Decisions

- No architecture document exists. The stack and hosting are already chosen and in the repository. Undecided technical points are left to the developers.
- The back end returns business error codes, and the front end maps them to message texts.
- The data model is single-user (one Provider per account, no teams) and planned for the full product scope, so later epics extend it without a rewrite. Sign-up stores the Trial start; the Trial is treated as always on until Epic 9.
- Issued refresh tokens are tracked server-side so older ones can be revoked. How they are tracked is a developer decision.
- Plan the Tax settings data so that a "new items are taxable by default" flag (open question) can be added later without a rewrite. The client's answer is needed before Story 4.3.
- The logo goes in private file storage, served through signed URLs.
- The transactional email service (verification, reset, "password changed") is introduced here and reused later for Documents. Known limitation: emails land in spam until a verified sending domain is set up.
- Design tokens (colour, typography, spacing, radii, two-tone focus ring) are shared CSS custom properties, authored in px and emitted as rem, with the system font stack. Only the light theme exists. The client asked for a dark theme that follows the phone's setting; the team is to propose its scope and timing.
- The shared formatters give $1,234.50, a true minus in "−$45.00", MM/DD/YYYY and 12-hour "8:00 AM–12:00 PM". Unit tests cover them.

## UX & Interaction Patterns

- **Shell:** a 64 px bottom tab bar below 1024 px and a 96 px left nav rail at 1024 px and wider, with labelled items Jobs, Calendar, Customers and More. A tab appears only once its surface exists (Jobs and More now). The header has the title, Back below a tab level, and a Notifications bell that shows "Coming soon" for now. There is no hamburger or drawer. The active tab and sub-tab are highlighted, and every button changes colour while pressed. At 1024 px and wider, sheets become centred dialogs.
- **More menu:** a "Settings" group with Company profile, Tax and time zone and Account. Other rows arrive with later epics.
- **Forms:** a visible label above every field; required fields marked with an asterisk and no "(optional)" labels; 56 px controls; tap targets of at least 48 px; a full-width primary button in a sticky action bar; errors shown in words with an icon and colour.
- **States:** nothing for the first 300 ms, then a content-shaped skeleton. Every surface, tab and sub-tab has its own empty, loading, error and success states. A successful save shows a 6-second "Saved." toast with no action, announced politely. Back never loses typed data.
- **After onboarding:** the Jobs tab shows "Welcome, {first name or business name}." with no tour or pop-ups.
- **Company profile preview:** shows the Document header as it will appear: logo or initials monogram, business name, phones, address and email.

## Cross-Story Dependencies

- Story 1.1 underpins every other story: skeleton, tokens, formatters and the error-code mapping.
- Stories 1.3, 1.4 and 1.9 build on the account and email service from Story 1.2. Story 1.2 stores the detected time zone, which Story 1.8 owns and lets the Provider edit.
- Story 1.5's "not ready to send" check is used by later send actions. Its skip path leads to the Company profile (Story 1.7).
- Stories 1.7, 1.8 and 1.9 are reached through the More menu (Story 1.6). Sign out lives on the Account screen.
- **Later epics:** Epic 2 adds the Customers tab and Epic 7 the Calendar tab. The bell goes live in Epic 4. Epics 4 and 5 show the Company profile on Documents and use Tax settings. Epic 9 uses the Trial start.
