# Epic 1 Context: Account, onboarding and Company profile

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A solo Provider can sign up on their phone, verify their email, enter just a business name and phone, and manage their Company profile, Tax settings and time zone, all inside an app shell with four-tab navigation and the agreed visual system. This is the foundation every later epic builds on: it includes the project skeleton (repo, front end, back end, database, hosting, CI), which is deployed over HTTPS from the first story. The Company profile later fills the header of every Estimate and Invoice, and Tax settings pre-fill every new Document.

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

- Auth is email and password only (no social or phone sign-in). Password: at least 8 characters, at least one capital letter and one digit; special characters allowed. Every password field has a show/hide toggle. Changing the account email is out of scope.
- Email confirmation link lifetime is 5 to 60 minutes (developers choose). Reset link lasts 60 minutes and is single use. Reset requests always give the same response whether or not the email exists. Error messages never reveal whether an email or account exists, or which credential was wrong, and never expose system details.
- Change password needs current, new and new-again; the new one must differ from the current one; the Provider stays signed in.
- Sessions: access token 1 hour, refreshed silently; refresh token 7 days, renewed together with the access token with earlier refresh tokens revoked. After 7 days idle, the Provider returns to sign-in with their drafts kept.
- Every request is scoped to the signed-in Provider; another Provider's data returns not-found. Needs an automated test.
- Onboarding asks only for business name and phone (phone required), and can be skipped. The account reports "not ready to send" until both exist. No Document can be sent until the email is verified.
- Company profile: business name (required, max 30; Latin letters, digits, spaces and . , ' " & / ( ) ! -); one or two phones (at least one, exactly 10 digits, no +1); address (optional, max 100, same characters as the name); email (optional, pre-filled with the sign-up email, editable or clearable); logo (optional JPG or PNG, size limit below 5 MB, exact value still open). No license number. Without a logo, show business initials.
- Profile and tax changes affect only unsent and new Documents; sent Versions keep their details.
- Tax settings: tax name (required, max 30; Latin letters, spaces and - . , ' & / ( ); no digits) and rate (0–100%, up to 3 decimals, shown without trailing zeros; invalid keystrokes are ignored). Both are required to save. Choosing 0% clears and locks the name. Tax is added on top; no "deducted" option. Until saved, no tax is applied to new Documents.
- Time zone: detected once from phone settings at first sign-in (no location permission), editable, not updated when travelling. Outside the U.S. it defaults to Eastern Time with an explanatory message. All event times are stored in UTC and shown in the Provider's zone; changing zone leaves existing Visits and sent Document dates unchanged.
- Cross-cutting: English (US) only; HTTPS only; passwords stored as salted hashes; responsive from 360 px wide; usable at 200% zoom and large text; availability 99.5% monthly (maintenance 1–5 AM US Eastern); sized for at least 1,500 paying Providers in year one; saves that fail keep typed input and show a retry banner; concurrent edits are refused with a "changed on another device, reload" message.
- Sign-up and Customer pages carry placeholder links for the privacy policy and terms, which the client's legal team supplies.

## Technical Decisions

- No architecture document exists. The stack and hosting are chosen by the developers in Story 1.1 and need team agreement.
- CI must build, test and deploy to an HTTPS staging URL.
- The back end returns business error codes and the front end maps them to message texts.
- Data model: one Provider per account (single-user, no teams), planned for the full product scope so later epics extend it without a rewrite. Store the Trial start at sign-up (the Trial is treated as always on until the Subscription epic).
- Tax settings data must be extendable later (a possible "new items taxable by default" flag) without a rewrite.
- Private file storage is needed for logos, with signed URLs.
- Transactional email service (verification and reset emails) is introduced here and reused later for Documents.
- Design tokens (colour, typography, spacing, radii, focus ring) are shared CSS custom properties, authored in px and emitted as rem; light theme only; system font stack. Shared formatters: $1,234.50, true minus "−$45.00", MM/DD/YYYY, 12-hour "8:00 AM–12:00 PM", with unit tests.
- Token and session-tracking mechanics, the behaviour on duplicate-email sign-up, and the confirmation-link lifetime are developer decisions.

## UX & Interaction Patterns

- App shell: bottom tab bar under 1024 px (64 px), left nav rail at 1024 px and wider (96 px), labelled items Jobs, Calendar, Customers, More. A tab appears only once its surface exists (Jobs and More now). Header has the title (plus Back below a tab level) and a Notifications bell that shows "Coming soon" for now. No hamburger or drawer. The active tab is highlighted, and every button changes colour while pressed.
- More menu lists Settings rows: Company profile, Tax and time zone, Account (other rows arrive with later epics).
- Forms: visible labels above fields, required fields marked with an asterisk, no "(optional)" labels, 56 px controls, 48 px minimum targets, full-width primary button in a sticky action bar, errors as words plus icon plus colour with focus on the first error.
- States: no loading indicator for the first 300 ms, then a content-shaped skeleton. Every surface needs empty, loading, error and success states, and each tab and sub-tab its own empty state. Save success shows a 6-second "Saved." toast with no action. Failed saves show a danger banner with Try again. Expired session returns to sign-in with "Please sign in again. Your drafts are saved." and then back to the same screen. Back never loses typed data.
- Onboarding is one screen with Continue and Skip for now, then lands on the Jobs tab with a welcome line and no tour or pop-ups. Company profile shows a live preview of the Document header (logo or initials, name, phones, address, email).
- Two-tone focus ring on every focusable element; no icon-only buttons except Back and the bell (with accessible names).

## Cross-Story Dependencies

- Story 1.1 underpins all other stories (skeleton, tokens, formatters, error-code mapping).
- Stories 1.3 and 1.4 build on the account and email service from Story 1.2. Story 1.2 also stores the detected time zone, which Story 1.8 owns and lets the Provider edit.
- Story 1.5 follows sign-up. Its "not ready to send" check is used by later send actions, and its skip path leads to the Company profile in Story 1.7.
- Stories 1.7, 1.8 and 1.9 are reached through the More menu from Story 1.6.
- Later epics extend this one: Customers adds its tab (Epic 2); Calendar adds its tab (Epic 7); the bell goes live in Epic 4; Epics 4 and 5 render the Company profile on Documents; Epic 4 uses Tax settings and a possible taxable-by-default setting; Epic 9 uses the Trial start and sign-in state.
