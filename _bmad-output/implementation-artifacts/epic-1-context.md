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

- **Accounts:** email and password only (no Google, Apple or phone code). Sign up, verify email, sign in, sign out, reset password, change password. Changing the sign-in email is out of scope.
- **Password rule:** at least 8 characters, one capital Latin letter, one digit; special characters allowed, not required. Every password field has a show/hide (eye) toggle. Change password needs current + new + new again; the new one must differ from the current one; the Provider stays signed in.
- **Link lifetimes:** email confirmation link expires within 5 to 60 minutes (developers choose). Reset link expires after 60 minutes and works once. A reset request gets the same response whether or not the email exists.
- **Error messages:** never reveal whether the email or password was wrong, or whether an account exists (failed sign-in: "That email and password don't match."), and never expose system details. The back end returns business error codes; the front end maps them to texts. Each message says what to do next.
- **Send gating:** no Document can be sent until the email is verified AND business name and at least one phone are set. Expose a "ready to send" check for later epics.
- **Onboarding:** one screen, two fields (business name, phone; phone required), skippable. Tax starts at 0%; time zone pre-set from the phone settings. No tour, no pop-up.
- **Company profile:** business name (required, up to 30 characters: Latin letters, digits, spaces between words and . , ' " & / ( ) ! -); one or two phones (at least one required, exactly 10 digits, no +1); address (optional, up to 100 characters, same character set); email (optional, pre-filled with the sign-up email, editable); logo (optional, JPG or PNG; size limit is below 5 MB and still undecided); no license number. Without a logo, show business initials. Changes apply to unsent and new Documents; sent Versions keep their details.
- **Tax settings:** tax name (up to 30 characters; Latin letters, spaces, - . , ' & / ( ); no digits) and rate 0 to 100%, up to 3 decimal places, shown without extra zeros; both required to save. Invalid keystrokes are ignored rather than showing errors. 0% clears and locks the name. Tax is always added on top; which items are taxed is chosen per Document; no "deducted" option. Until saved, no tax is applied to new Documents. Changes affect new Documents only. Keep the data shape open to one possible later setting, "new items taxable by default" (client answer pending).
- **Time zone:** detected once from the phone settings at first sign-in (no location permission), does not change when travelling, editable. Outside the U.S. it defaults to Eastern Time with the message "Eastern Time is set by default. Please select the correct Time zone in Settings." Event times are stored in UTC and shown in this zone; changing it leaves existing Visits and sent-Document dates unchanged. The zone name appears only on this screen.
- **Trial:** store the sign-up time as the Trial start; the Trial is treated as always on until Epic 9.
- **Security:** HTTPS only; passwords stored only as salted hashes. Access token 1 hour, refreshed silently; refresh token 7 days (inactive 7 days means sign in again). The refresh token is renewed with the access token and earlier ones are revoked. Every request is scoped to the signed-in Provider; another Provider's record returns not-found, proven by an automated test.
- **Formats:** English (US) only, USD, "$1,234.56", true minus "−$45.00", MM/DD/YYYY, 12-hour times "8:00 AM–12:00 PM".
- **Platform and performance:** mobile-first responsive web app, works from 360 px with no horizontal scroll; latest two versions of iOS Safari, Android Chrome, desktop Chrome, Edge, Safari. Provider screens usable within 3 s on 4G (p75).
- **Ops:** 99.5% monthly uptime target, maintenance only 1 to 5 AM US Eastern; sized for at least 1,500 paying Providers in year one.
- **Legal:** placeholder links for privacy policy and terms on sign-up and Customer pages (client's legal team supplies them).
- **Failure and concurrency:** a failed save keeps what was typed and shows a "Couldn't save" banner with Try again; a stale save is refused with "changed on another device, Reload". No offline mode.
- **Accessibility:** no full WCAG requirement; must work at 200% zoom and large-text settings, targets at least 48 px, visible labels above fields, required fields marked with an asterisk and no "(optional)" labels.

## Technical Decisions

- **No architecture document.** Story 1.1 sets up repo, front end, back end, database, hosting and CI with deploys to an HTTPS staging URL; the developers choose the stack.
- **Data model:** exactly one Provider per account, single-user, no teams. Plan it for the full agreed scope (Customers, Jobs, Estimates and Invoices with immutable Versions, per-Provider numbering, Payments, Expenses, Visits, Subscription) so later epics extend it without a rewrite.
- **Session tokens:** track issued refresh tokens and revoke older ones on renewal, so a stolen older token can't mint a new access token; how they're tracked is the developers' choice.
- **Design tokens:** shared CSS custom properties for colours, type, spacing, radii and the two-tone focus ring. Light theme only, system font stack, type authored in px and emitted as rem, nothing below 16 px, tabular numerals on amounts. Any component library must be restyled to match.
- **Shared formatters** for amount, date and time range, with unit tests.
- **Transactional email** for verification and reset links, from a verified domain (SPF, DKIM, DMARC) with bounce tracking; Epic 4 reuses it. Service choice is open.
- **Private file storage** for logos with signed URLs; later shared with Photos. Choice is open.

## UX & Interaction Patterns

- **Navigation:** 64 px bottom tab bar below 1024 px, 96 px left rail from 1024 px; labelled items (icon plus word), active tab blue and always visible. A tab appears only once its surface exists: Jobs and More now, Customers in Epic 2, Calendar in Epic 7. No hamburger, no drawer.
- **Header:** title on the left (← Back below tab level), Notifications bell on the right with an accessible name. Until notifications ship (Epic 4) tapping the bell shows "Coming soon".
- **More menu:** a "Settings" group with Company profile, Tax and time zone, Account for now; other rows are added as epics ship.
- **Surfaces:** P-01 Sign up / Sign in / Reset / Verify, P-02 Onboarding, P-03 Jobs home (first run "Welcome, {name}."), P-21 Company profile with a preview block (logo or 48 px initials monogram, name, phones, address, email), P-23 Tax and time zone, P-26 Account (with Sign out).
- **Banner:** info banner "Confirm your email to send documents." with Resend confirmation until verified; banners are not dismissible while the problem lasts.
- **Components:** primary button 56 px, at most one per screen, full width in the sticky action bar; controls 56 px tall; every button changes colour while tapped; toast "Saved." lasts 6 s, carries no action, announced politely; confirm dialogs only for irreversible actions; sheets become centred dialogs on desktop and trap and return focus.
- **States:** nothing for the first 300 ms, then a content-shaped skeleton; working buttons show a spinner and stay disabled; errors as words plus icon plus colour with focus on the first error; an expired session returns to P-01 with "Please sign in again. Your drafts are saved." and then to the same screen. Every surface and every tab or sub-tab needs its own empty, loading, error and success states.
- **Interaction:** logical focus order, motion at most 200 ms (none with reduced motion), phone keypad on phone fields, Back never loses typed data. Voice: a helpful neighbour texting; short sentences, no jargon, no exclamation marks.

## Cross-Story Dependencies

- Story 1.1 comes first (skeleton, tokens, formatters, CI).
- Stories 1.3 to 1.9 depend on the accounts from Story 1.2. The email-dependent stories (1.2, 1.4) need the transactional email service.
- Signed-out P-01 pages: Sign in, Sign up, Verify email and the reset screens (Story 1.4) share one card look (grey page, heading, text and fields in a white card) from the `auth-card` mixin (`styles/_auth-card.scss`); the old `auth-page` styles are gone. Every password field is the shared `<app-password-field>` with Show/Hide; the password rules are in `features/auth/shared/password-rules.ts`.
- Story 1.5 provides the "ready to send" check. Story 1.6 provides the shell, More menu and state patterns that Stories 1.7 to 1.9 and all later epics reuse.
- Later epics: Epics 4 and 5 render the Company profile and tax on Documents, enforce send gating, and snapshot profile and tax on sent Versions; Epic 4 makes the bell live. Epic 9 replaces "Trial always on" and adds Read-only blocking to these screens (subscribing and changing the password stay allowed). Epic 10 adds the blocked-account message on P-01.
