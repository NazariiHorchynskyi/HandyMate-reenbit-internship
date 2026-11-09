# Epic 1 Context: Account, onboarding and Company profile

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Give a solo US service Provider a working, deployed, mobile-first app they can sign up to on their phone with just an email and password, verify their email, enter only a business name and phone, and then manage their Company profile, Tax settings, time zone and account credentials inside an app shell that uses the agreed visual system. This epic is the foundation every later epic builds on: the project skeleton, CI and staging deploy, shared design tokens and formatters, per-Provider data isolation, and a data model planned for the full agreed scope so later epics extend it without a rewrite. No architecture document exists; stack, hosting and email service are the team's choice.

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

- **Auth is email + password only** (no social login or phone codes). One Provider per account; single-user model, no teams.
- **Password rule:** at least 8 characters. The client later asked that at least one capital letter and one digit be required; special characters allowed but not required. Store only salted hashes.
- **Sessions:** the plan says re-sign-in after 30 days of inactivity, but the client asked for shorter: access token lasting hours (1–2 h at most), refresh token about one business week (3–5 days, at most 7). Expired session returns to sign-in with "Please sign in again. Your drafts are saved." and then back to the same screen.
- **Email verification link** must expire (the client suggested anywhere from minutes up to an hour). Until verified, an info banner "Confirm your email to send documents." with **Resend confirmation** shows; no Document can be sent.
- **Password reset:** same response whether or not the email exists; link valid 60 minutes, single-use. The client made reset part of the guaranteed scope.
- **No information leaks in errors:** sign-in failure says only "That email and password don't match." Error messages must help the user without exposing system details.
- **Change email:** the plan has it (old email stays active until the new one is confirmed), but the client suggested moving it out of the MVP. Password change and reset stay in.
- **Onboarding:** one screen, business name + phone (phone required). Tax starts at 0%, time zone detected from the browser. Sign-up time is stored as the Trial start; treat the Trial as always on until Epic 9. An account without business name or phone reports "not ready to send".
- **Company profile:** business name, one or more phones (at least one required), optional address, optional logo (JPG/PNG, ≤ 5 MB). No license number field. Changes affect only Documents sent afterwards.
- **Tax settings:** name + rate (0–25%), applied on the total or per item, added or included, plus a "deducted" option. The client's answers lean toward a manually entered rate on the total, and "deducted" is still unclear, so confirm before building beyond that. Sent Documents keep the tax they were sent with.
- **Locale:** English (US) only; USD; `$1,234.56`, true minus `−$45.00`, `MM/DD/YYYY`, 12-hour times. Event times stored in UTC and shown in the Provider's time zone.
- **Security/isolation:** HTTPS only; every request is checked against the signed-in Provider; another Provider's record returns not-found. An automated test must prove this.
- **Reliability:** if a save fails (no offline mode), keep typed input and show the danger banner with **Try again**. If the record changed on another device, refuse the save and offer **Reload**.
- **Non-functional targets:** works from 360 px wide; Provider screens usable within 3 s on 4G (p75); 99.5% monthly uptime; sized for at least 1,500 paying Providers in year one. No abuse/sending limits beyond email verification.
- Sign-up page carries placeholder links for the privacy policy and terms, which the client's legal team will supply.

## Technical Decisions

- The stack, hosting and email service are the team's call (the client has no preference). Story 1.1 owns repo, front end, back end, database, hosting and CI with auto-deploy to an HTTPS staging URL.
- The data model is planned up front for the whole product (Customers, Jobs, Estimates/Invoices with immutable Versions, per-Provider numbering, Payments, Expenses, Visits, Subscription) but stays single-user.
- Suggested pattern: the back end returns business error codes that the front end maps to user-facing messages.
- The transactional email service needs a verified sending domain (SPF/DKIM/DMARC) and bounce tracking. Epic 1 uses it for verification, reset and email-change mails; Epic 4 reuses it.
- Logos go to private file storage served by signed URLs (the same store later holds Photos).
- Design tokens (colour, type, spacing, radii, focus ring) come straight from the DESIGN.md frontmatter. Type is authored in px and emitted in rem (16 px = 1 rem). Light theme only.
- Shared formatters for amounts, dates and times are unit-tested and used everywhere.

## UX & Interaction Patterns

- Navigation: 64 px bottom tab bar under 1024 px; 96 px left nav rail at 1024 px and wider. Labelled icon+word tabs, active one blue. A tab appears only when its surface exists (Jobs and More now). The header has the title (+ ← Back below tab level) and a Notifications bell placeholder with an accessible name. No hamburger or drawer.
- More menu (P-17) "Settings" group: Company profile, Tax and time zone, Account. Other rows arrive with later epics.
- Forms: visible labels above fields, 56 px controls, at least 48 × 48 px tap targets, one full-width primary in a sticky action bar. Errors appear in words + icon + colour, with focus moved to the first error. Phone keypad for phones.
- Toast "Saved.": 6 s, no action, announced politely. Loading: nothing for 300 ms, then a content-shaped skeleton. Working buttons show a spinner and stay disabled.
- Banners are not dismissible while the problem lasts. Back never loses typed data. No tours or pop-ups. After onboarding, Jobs home shows "Welcome, {name}."
- Company profile shows a live preview of the Document header (logo or initials monogram, name, phones, address).
- Tax "on total / per item" and "added / included" are segmented controls.
- Accessibility floor: 18 px body text, nothing under 16 px; works at 200% zoom and with large text, with no truncation or horizontal scroll; two-tone focus ring; motion ≤ 200 ms and none with reduced motion. Every Provider surface must match the empty/loading/error/success states table in EXPERIENCE.md.

## Cross-Story Dependencies

- 1.1 comes before everything. 1.2 then 1.3 provide auth and isolation for all later stories. 1.4 reuses the email service from 1.2.
- 1.5 sets the "ready to send" check that Epics 4–5 use to disable Send. The banner from 1.2 likewise gates sending.
- 1.6 provides the shell that 1.7–1.9 live in; Customers (Epic 2) and Calendar (Epic 7) add tabs later, and the bell goes live in Epic 4.
- 1.7's profile renders on Documents and Customer pages in Epics 4–5. 1.8's tax settings pre-fill every Estimate and Invoice. The time zone drives Calendar (Epic 7).
- The Trial start stored in 1.2 is used by Epic 9. Read-only mode later blocks edits but must still allow password change.
