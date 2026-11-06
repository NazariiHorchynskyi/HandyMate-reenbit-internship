# Epic 1 Context: Account, onboarding and Company profile

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider (a solo service provider, often around 60 and not comfortable with technology) can sign up on their phone, verify their email, give only a business name and a phone number, and then manage their Company profile, Tax settings and time zone. All of this sits inside a deployed app shell that uses the agreed visual system and four-tab navigation. The epic lays the foundation for every later epic: the project skeleton, CI and hosting, design tokens, shared formatters, auth and per-Provider data isolation, the shared state patterns, and the "ready to send" checks that later Document sending depends on. No architecture document exists, so stack and infrastructure choices are left to the team (marked as needing an architecture decision).

## Stories

- Story 1.1: Project skeleton with the visual system, deployed
- Story 1.2: Sign up with email and password
- Story 1.3: Sign in, sign out and session handling
- Story 1.4: Reset a forgotten password
- Story 1.5: Minimal onboarding: business name and phone
- Story 1.6: App shell: navigation, header and More menu
- Story 1.7: Edit the Company profile
- Story 1.8: Tax settings and time zone
- Story 1.9: Account: change email and password

## Requirements & Constraints

- **Accounts:** email and password sign-up, email verification, sign in and out, password reset, change of email. Passwords need at least 8 characters. Reset links expire after 60 minutes and can be used once. A reset request always gets the same response, whether or not the email exists. A wrong sign-in never says which field was wrong. When a Provider changes their email, the old email stays active until the new one is confirmed. Changing the password needs the current password.
- **Send gating:** no Document can be sent until the email is verified AND the business name and at least one phone are filled in. Expose this as a "ready to send" check that later epics consume.
- **Onboarding:** one screen with exactly two fields, business name and phone (the phone is required). Tax starts at 0%. The time zone is detected from the browser at sign-up. There is no tour and no pop-up.
- **Company profile:** business or brand name; one or more phones (at least one is always required); optional address; optional logo (JPG or PNG, 5 MB or less, other files refused with the reason in words). There is no license number field. Profile changes apply only to Documents sent afterwards, because sent Versions are immutable snapshots.
- **Tax settings:** tax name, rate from 0% to 25%, on the total or per item, added on top or included, plus a "deducted" option (unconfirmed with the client). The product doesn't validate the rate beyond these bounds. These settings pre-fill each new Document.
- **Trial:** store the sign-up time as the Trial start. The Trial is treated as always on until Epic 9.
- **Security:** HTTPS only. Passwords stored only as salted hashes. Sessions expire after 30 days of inactivity. Every request is scoped to the signed-in Provider, and another Provider's record returns not-found, proven by an automated test.
- **Formats and locale:** English (US) only, USD, $1,234.56, a true minus "−$45.00", MM/DD/YYYY, 12-hour times "8:00 AM–12:00 PM". Event times are stored in UTC and shown in the Provider's time zone.
- **Platform:** a mobile-first responsive web app that works from 360 px wide with no horizontal scroll. Targets are the two latest versions of iOS Safari, Android Chrome, and desktop Chrome, Edge and Safari. Provider screens should be usable within 3 s on 4G (p75).
- **Ops:** 99.5% monthly uptime target, with maintenance only from 1 to 5 AM US Eastern. Sized for at least 1,500 paying Providers in year one.
- **Legal:** sign-up and Customer pages need placeholder links for the privacy policy and terms, which the client's legal team will supply.
- **Concurrency and failure:** a stale save is refused with "This was changed on another device. Reload to see the latest." A failed save keeps what the Provider typed and shows the "Couldn't save…" banner with Try again. There is no offline mode.

## Technical Decisions

- **No architecture document.** The team chooses the stack and hosting. Story 1.1 sets up the repo, front end, back end, database, hosting and CI with deploys to an HTTPS staging URL.
- **Data model:** exactly one Provider per account, single-user, no teams. Plan the model for the full agreed scope so later epics extend it without a rewrite. The Company profile holds the business details plus settings (tax, time zone).
- **Design tokens:** use the DESIGN.md frontmatter exactly, as shared CSS custom properties: colours, type, spacing, radii and the focus ring. Light theme only. System font stack. Author type in px and emit it as rem (16 px = 1 rem) so large-text settings and 200% zoom scale. Nothing below 16 px. Tabular numerals on amounts.
- **Shared formatters** for amount, date and time-range, with unit tests (for example 1234.5 → "$1,234.50", −45 → "−$45.00").
- **Transactional email** is needed for verification, reset and email-change links. It sends from a verified domain (SPF, DKIM, DMARC) and tracks bounces. The service choice needs an architecture decision.
- **Private file storage** for logos, served through signed URLs. It needs an architecture decision and is shared later with Photos.
- **Any component library** must be restyled to match the tokens.

## UX & Interaction Patterns

- **Navigation:** a 64 px bottom tab bar below 1024 px and a 96 px left rail at 1024 px and up. Tabs are labelled with an icon plus a word, and the active tab is blue. A tab appears only once its surface exists: Jobs and More now, Customers in Epic 2, Calendar in Epic 7. There is no hamburger and no drawer.
- **Header:** the title on the left (with ← Back below tab level) and a Notifications bell slot on the right that has an accessible name. The bell goes live in Epic 4.
- **More menu (P-17):** a "Settings" group with Company profile, Tax and time zone, and Account for now. Other rows are added as their epics ship.
- **Surfaces:** P-01 Sign up / Sign in / Reset / Verify, P-02 Onboarding, P-03 Jobs home (first run: "Welcome, {name}."), P-21 Company profile (with a preview block: logo or a 48 px initials monogram, business name, phones, address), P-23 Tax and time zone (segmented controls for total/per item and added/included), P-26 Account (with Sign out).
- **Banners:** the unverified-email banner "Confirm your email to send documents." with Resend confirmation stays until the email is verified.
- **Components:** the primary button is 56 px, full width in the sticky action bar, and at most one per screen. Controls are 56 px tall, tap targets at least 48 × 48 px, and every field has a visible label above it. Toasts ("Saved.") last 6 s, carry no action and are announced politely. Confirm dialogs are used only for irreversible actions. Sheets become centred dialogs on desktop and trap and return focus.
- **States:** show nothing for the first 300 ms, then a content-shaped skeleton. Working buttons show a spinner and stay disabled. Errors are shown in words plus an icon plus colour, and focus moves to the first error. An expired session returns to P-01 with "Please sign in again. Your drafts are saved." and then back to the same screen. Every surface needs its empty, loading, error and success states from the EXPERIENCE.md state table.
- **Accessibility and interaction:** two-tone focus ring on every focusable element, logical focus order, motion of 200 ms or less (none with reduced motion), no time limits. Tap is the only required gesture. Use the phone keypad for phone fields. Back never loses typed data.
- **Voice:** a helpful neighbour texting. Short sentences, no jargon, no exclamation marks.

## Cross-Story Dependencies

- Story 1.1 comes before everything else (skeleton, tokens, formatters, CI).
- Stories 1.3 to 1.9 depend on accounts from Story 1.2. The email-dependent stories (1.2, 1.4, 1.9) need the transactional email service.
- Story 1.5 provides the "ready to send" check. Story 1.6 provides the shell, P-17 and the state patterns that Stories 1.7 to 1.9 and all later epics reuse.
- **Later epics:** Epics 4 and 5 render the Company profile on Documents and enforce send gating. Epic 9 replaces "Trial always on" and adds Read-only blocking to these screens (subscribing and changing the password stay allowed). Epic 10 adds the blocked-account message on P-01. Profile and tax snapshots on sent Versions come with Epic 4.
