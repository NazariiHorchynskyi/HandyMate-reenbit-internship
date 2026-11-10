# Epic 1 Context: Account, onboarding and Company profile

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

A Provider (a solo service provider, often around 60 and not comfortable with technology) can sign up on their phone, verify their email, give only a business name and a phone number, and then manage their Company profile, Tax settings and time zone. All of it sits in a deployed app shell with the agreed visual system and four-tab navigation. The epic lays the foundation for every later epic: project skeleton, CI and hosting, design tokens, shared formatters, auth with per-Provider data isolation, shared state patterns, and the "ready to send" check that Document sending depends on. No architecture document exists; stack and infrastructure are the team's choice.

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

- **Accounts:** email and password only (no Google, Apple or phone code). Sign up, verify email, sign in, sign out, reset a forgotten password, change password. Changing the sign-in email is out of scope for the MVP.
- **Password rule:** at least 8 characters, at least one capital letter and one digit; special characters allowed, not required. Changing the password needs the current password.
- **Link lifetimes:** email confirmation link expires within 5 to 60 minutes (developers choose). Reset link expires after 60 minutes and works once. A reset request gets the same response whether or not the email exists.
- **Error messages:** never reveal whether the email or the password was wrong, or whether an account exists (a failed sign-in says only "That email and password don't match."), and never expose system details. The back end returns business error codes; the front end maps them to texts. Each message tells the user what to do next.
- **Send gating:** no Document can be sent until the email is verified AND the business name and at least one phone are set. Expose this as a "ready to send" check for later epics.
- **Onboarding:** one screen, two fields (business name, phone; phone required), skippable. Tax starts at 0%, time zone is detected from the browser at sign-up. No tour, no pop-up.
- **Company profile:** business name; one or more phones (at least one always required); optional address; optional logo (JPG or PNG, other files refused with the reason in words); no license number. Profile changes apply only to Documents sent afterwards because sent Versions are immutable snapshots.
- **Tax settings:** tax name and rate (0% to 25%); tax is always added on top; which items are taxed is chosen on each Document, not here; no "deducted" option. These pre-fill every new Document. Keep the data shape open to one later setting ("new items taxable by default"), still awaiting a client answer.
- **Time zone:** editable; event times stored in UTC and shown in the Provider's time zone.
- **Trial:** store the sign-up time as the Trial start; the Trial is treated as always on until Epic 9.
- **Security:** HTTPS only; passwords stored only as salted hashes. Access token lives 1 hour and is refreshed silently; refresh token lives 7 days, so after 7 days of inactivity the Provider signs in again. Every request is scoped to the signed-in Provider; another Provider's record returns not-found, proven by an automated test.
- **Locale and formats:** English (US) only, USD, $1,234.56, a true minus "−$45.00", MM/DD/YYYY, 12-hour times "8:00 AM–12:00 PM".
- **Platform and performance:** mobile-first responsive web app, works from 360 px with no horizontal scroll; latest two versions of iOS Safari, Android Chrome, desktop Chrome, Edge and Safari. Provider screens usable within 3 s on 4G (p75).
- **Ops:** 99.5% monthly uptime target with maintenance only 1 to 5 AM US Eastern; sized for at least 1,500 paying Providers in year one. No abuse or sending limits beyond the email-verification rule (further limits are open, Epic 4).
- **Legal:** placeholder links for privacy policy and terms on sign-up and Customer pages (client's legal team supplies them).
- **Failure and concurrency:** a failed save keeps what was typed and shows a "Couldn't save" banner with Try again; a stale save is refused with a "changed on another device, Reload" message. No offline mode.
- **Accessibility:** no full WCAG requirement; must work at 200% zoom and large-text settings, targets at least 48 px, visible labels above fields.

## Technical Decisions

- **No architecture document.** Story 1.1 sets up repo, front end, back end, database, hosting and CI with deploys to an HTTPS staging URL. The plan names Azure as the deploy target.
- **Data model:** exactly one Provider per account, single-user, no teams. Plan it for the full agreed scope (Customers, Jobs, Estimates and Invoices with immutable Versions, per-Provider numbering, Payments, Expenses, Visits, Subscription) so later epics extend it without a rewrite.
- **Session tokens:** keep track of issued refresh tokens and revoke old ones when a refresh token is renewed, so a stolen older token cannot mint a new access token. The team's answer on how this is handled is still pending.
- **Design tokens:** use the DESIGN.md token set as shared CSS custom properties (colours, type, spacing, radii, focus ring). Light theme only, system font stack, type authored in px and emitted as rem, nothing below 16 px, tabular numerals on amounts. Any component library must be restyled to match.
- **Shared formatters** for amount, date and time range, with unit tests.
- **Transactional email** for verification and reset links, from a verified domain (SPF, DKIM, DMARC) with bounce tracking; Epic 4 reuses it; service choice is open.
- **Private file storage** for logos with signed URLs; later shared with Photos; choice is open.

## UX & Interaction Patterns

- **Navigation:** 64 px bottom tab bar below 1024 px, 96 px left rail at 1024 px and up; labelled items (icon plus word), active tab blue and always visible. A tab appears only once its surface exists: Jobs and More now, Customers in Epic 2, Calendar in Epic 7. No hamburger, no drawer.
- **Header:** title on the left (← Back below tab level) and a Notifications bell on the right with an accessible name. Until notifications ship (Epic 4) the bell stays as a placeholder; tapping it shows "Coming soon".
- **More menu (P-17):** a "Settings" group with Company profile, Tax and time zone, Account for now; other rows are added as epics ship.
- **Surfaces:** P-01 Sign up / Sign in / Reset / Verify, P-02 Onboarding, P-03 Jobs home (first run "Welcome, {name}."), P-21 Company profile with preview block (logo or 48 px initials monogram, name, phones, address), P-23 Tax and time zone, P-26 Account (with Sign out).
- **Recent client decisions, not yet in the story text:** the Company profile gets an optional Email field, pre-filled with the sign-up email and changeable; required fields are marked with an asterisk and "(optional)" labels are dropped; password fields get a show/hide eye toggle (Stories 1.2, 1.4, 1.9); the 5 MB logo limit is judged too large and a smaller value is still to be set; the overall screen style (flat vs cards) is undecided.
- **Banner:** an info banner "Confirm your email to send documents." with Resend confirmation stays until the email is verified. Banners are not dismissible while the problem lasts.
- **Components:** primary button 56 px, at most one per screen, full width in the sticky action bar; controls 56 px tall; toasts ("Saved.") last 6 s, carry no action, announced politely; confirm dialogs only for irreversible actions; sheets become centred dialogs on desktop and trap and return focus.
- **States:** nothing for the first 300 ms, then a content-shaped skeleton; working buttons show a spinner and stay disabled; errors as words plus icon plus colour with focus on the first error; an expired session returns to P-01 with "Please sign in again. Your drafts are saved." and then to the same screen. Every surface needs its empty, loading, error and success states from the EXPERIENCE.md state table.
- **Text size:** 18 px body text, nothing under 16 px.
- **Interaction:** two-tone focus ring, logical focus order, motion at most 200 ms (none with reduced motion), phone keypad on phone fields, Back never loses typed data. Voice: a helpful neighbour texting; short sentences, no jargon, no exclamation marks.

## Cross-Story Dependencies

- Story 1.1 comes first (skeleton, tokens, formatters, CI).
- Stories 1.3 to 1.9 depend on the accounts from Story 1.2. The email-dependent stories (1.2, 1.4) need the transactional email service.
- Story 1.5 provides the "ready to send" check. Story 1.6 provides the shell, P-17 and the state patterns that Stories 1.7 to 1.9 and all later epics reuse.
- Later epics: Epics 4 and 5 render the Company profile on Documents and enforce send gating; Epic 4 makes the bell live and snapshots profile and tax on sent Versions. Epic 9 replaces "Trial always on" and adds Read-only blocking to these screens (subscribing and changing the password stay allowed). Epic 10 adds the blocked-account message on P-01.
