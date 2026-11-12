---
title: '1.4-T3 Switch the signed-out pages to the card layout'
type: 'refactor'
created: '2026-11-11'
status: 'done'
baseline_commit: '9aef248a29a84d5cb77147399749550e8914a4b4'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story4/design-note-card-layout.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Only the reset page has the canvas look (grey page, white bordered card). Sign in, Sign up and Verify email are a plain white page on a phone, use a 22 px heading on Verify email, and keep their own Show/Hide markup (three copies). The old `auth-page` styles and the copy inside Verify email use almost the whole 4 kB component style budget.

**Approach:** The Design Note `docs/design/epic1/story4/design-note-card-layout.md` is the main source. Move the reset page's card rules into one `auth-card` mixin used by all four pages; put heading, text, fields and the switch line inside the card; use `<app-password-field>` on Sign in and Sign up; move the password rules to `shared/`. Client only.

## Boundaries & Constraints

**Always:**
- **Look (all four pages):** `main.page` > `.column` > `.card` > (`.panel` + `app-sticky-action-bar`). Heading (28 px, `headline`) and text are the first children of the panel. Below 1024 px `.card` is `display: contents` (the bar sticks to the screen bottom, outside the card); from 1024 px `.card` has the border, radius and padding and the button is inside. Pages without a bar (Verify email "confirming") have the panel only. Reset page look does not change except heading and text moving into the card.
- **Styles:** `styles/_auth-card.scss` holds the `auth-card` mixin (taken from the reset page, not redesigned): `:host`, page, column, card, panel, title, lead, switch line. Each page includes it once. Field styles stay in the `fields` mixins; each page keeps only its own extras. Delete `_auth-page.scss` and Verify email's copy. `sign-in-page.scss` uses `margin-inline-start` again.
- **Budget:** read the four page style sizes from `ng build`. If one is over 4 kB, raise `anyComponentStyle` `maximumWarning` in `angular.json` (e.g. 5 kB) with a comment saying why; do not squeeze rules.
- **Password field:** new input `autocomplete` (`'new-password' | 'current-password'`, default `'new-password'`), set on the inner `<input>`. Sign in passes `current-password`, Sign up `new-password`. Both use `<app-password-field [formField]=… inputId errorId errorShown>` (Sign up also `hintId`); their `visible` signal, toggle markup and `passwordDescribedBy` go. Focus on first error, read-only while sending and server field errors keep working.
- **Rules:** `features/auth/shared/password-rules.ts` (+ spec, moved from `sign-up-validators.spec.ts`) holds `PASSWORD_MIN/MAX_LENGTH`, `PASSWORD_HINT`, the rule messages, `checkPasswordRules`, `isStrongPassword`, `passwordErrors`, the password error kinds and the shared `server` kind. Kind strings stay the same (`passwordTooShort`, …), so no message changes. `sign-up-validators.ts` keeps `SignUpModel`, the email/server kinds and `signUpSchema`. Reset and Sign up import from the shared file.
- **Behaviour unchanged:** every request, validation, error text, focus move and navigation, form logic and text (except the Verify email heading 22 -> 28 px). Long headings wrap with no horizontal scroll at 360 px and 200% zoom.
- Rewrite the stale comment above `RESET_PASSWORD_PATH` in `sign-in-page.ts` (`/reset-password` exists).
- **Docs:** `deferred-work.md`: close the two items (shared layout / budget / `margin-inline-start`; Sign in and Sign up to `<app-password-field>` + comment), with the note of how they were done; update the Show/Hide and `auth-page` lines of `epic-1-context.md` and the "Not touched" and "Third copy" lines of `design-note-recovery-screens.md`.

**Never:** server, API or `openapi.json` changes; new routes; hand edits to `api/generated/`; new npm dependencies; global `auth-*` classes or an `<app-auth-card>` component; changes to `app-banner`, `app-sticky-action-bar`, `app-field-error`, `ProviderShell`, services, routes or guards; any form logic or text change; squeezing rules to fit the budget; a leftover `auth-page` reference.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Phone / tablet | 360, 768 px, any page | grey page, white bordered card with heading, text, fields; bar at screen bottom, outside the card | N/A |
| Desktop | 1024, 1440 px | centred card (`$auth-card-max-width`) with the button inside | N/A |
| Verify email "confirming" | no button | card holds heading and status line only | N/A |
| Sign in password | `autocomplete` | inner input has `current-password`; Show/Hide works | N/A |
| Sign up / Reset password | `autocomplete` | inner input has `new-password` (default) | N/A |
| Sign up server error on password | `400 auth.password_too_weak` | text under the field; focus on the field | N/A |
| Long heading | "Confirming your email…" at 360 px, 200% zoom | wraps, no horizontal scroll | N/A |

</frozen-after-approval>

## Code Map

All under `src/client/src/` unless noted.
- `styles/_auth-page.scss` -- delete. `styles/_fields.scss`, `_breakpoints.scss` -- reuse (`typography`, `field-*`, `text-action`, `button-primary`, `desktop-up`, `below-desktop`, `$auth-card-max-width`); no change.
- `app/features/auth/reset-password/reset-password-page/reset-password-page.{html,scss,ts}` -- source of the card rules (`.page`, `.column`, `.intro`, `.panel`, `.card`, `.title`, `.lead`); heading/lead move into `.panel`; keep `.back`, `.back-link`, `.status`, field styles as page extras; imports `PASSWORD_HINT, SIGN_UP_ERROR, passwordErrors` from `sign-up-validators` (line ~32, ~257 `SIGN_UP_ERROR.server`).
- `app/features/auth/sign-in/sign-in-page/*`, `sign-up/sign-up-page/*` -- currently `main.page > form.card > .content`; own Show/Hide markup, `visible` signal, `toggleVisible`; Sign up `passwordDescribedBy`. Specs query `.lead`, `.switch`, `toggle()` helper (lines ~76, ~72), `autocomplete` (lines ~161).
- `app/features/auth/sign-up/sign-up-validators.ts` (+ `.spec.ts`) -- split as above.
- `app/features/auth/verify-email/verify-email-page/*` -- `.card > .phase > .content`, heading `title` role (22 px); own copy of the old styles; spec queries `.lead`.
- `app/shared/ui/password-field/password-field.{ts,spec.ts,scss}` -- hard-coded `autocomplete="new-password"` becomes the typed input; spec gets default and `current-password` cases.
- `angular.json` -- `anyComponentStyle` budget (`maximumWarning: 4kB`).
- `_bmad-output/implementation-artifacts/{deferred-work,epic-1-context}.md`, `docs/design/epic1/story4/design-note-recovery-screens.md` -- notes to update.

## Tasks & Acceptance

**Execution:**
- [x] `styles/_auth-card.scss` -- new `auth-card` mixin from the reset page's rules -- one shared card style
- [x] `reset-password-page/*` -- include the mixin, move heading and text into the card, import rules from `shared/` -- first page, no visual change else
- [x] `shared/password-rules.ts` (+ spec), `sign-up-validators.ts` (+ spec), reset and sign-up imports -- move the password rules
- [x] `password-field/*` (+ spec) -- `autocomplete` input, default `new-password`
- [x] `sign-in-page/*`, `sign-up-page/*` (+ specs) -- card markup/classes, `<app-password-field>`, `margin-inline-start`, stale comment
- [x] `verify-email-page/*` (+ spec) -- card markup, 28 px heading, delete own styles
- [x] `styles/_auth-page.scss` -- delete; `angular.json` -- budget only if a page is over 4 kB
- [x] notes: `deferred-work.md`, `epic-1-context.md`, `design-note-recovery-screens.md`

**Acceptance Criteria:**
- Given 360, 768, 1024 and 1440 px and 200% zoom, when each of the four pages (Verify email in each phase) renders, then it matches the card layout, the bar stays outside the card below 1024 px, and there is no horizontal scroll.
- Given `grep auth-page` over `src/client/src` and `angular.json`, then nothing is left.
- Given `ng build`, then no component style budget warning, or a deliberate raise with a comment.

## Implementation Notes

- Built as in the Design Note. `npm run check` passes (41 files, 669 tests, build). `grep auth-page` over `src` and `angular.json`: nothing.
- Component style sizes from `ng build`: reset 4.12 kB (122 bytes over the old 4 kB), Sign in 3.72 kB, Sign up 3.67 kB, Verify email 2.25 kB, password-field 1.47 kB. `anyComponentStyle` `maximumWarning` raised to 5 kB in `angular.json` with a comment (spec allows it); no rules squeezed.
- Decided in code: shared `SERVER_ERROR = 'server'` and `PASSWORD_ERROR` kinds in `password-rules.ts` (`SIGN_UP_ERROR` keeps `emailInvalid` and `server`); `$auth-intro-pull` in `_auth-card.scss` keeps the text 8 px under the heading inside the panel's 24 px gap; the sign-in and sign-up specs find the form message by `app-banner.banner-danger` because `.form-message` is gone.
- Small visual shifts that follow the spec: on the reset page the card starts 24 px under the back arrow as before and the heading is now inside it (16 px padding); the gap from heading to banner is 24 px on Verify email (was 16 px).
- Checked in the browser pane by the implementer: Sign in at 360 px and 200% zoom, Sign up at 1024, Reset at 768 and 1440, Verify email "failed" at 360. Not checked: every page at every width, Verify email "confirming", "confirmed" and "invalid", the other reset phases (no API running).

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-11): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V; no gaps filed).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| B1 | No test that Sign in's input has `current-password` | false | `sign-in-page.spec.ts` line ~161 reads `#sign-in-password` (the inner input) and expects `current-password`; Sign up and Reset specs do the same for `new-password` | reject |
| B2 / E2 | Static `autocomplete="…"` on `<app-password-field>` also stays on the host | low | true; harmless, but design note risk 7 says the host attribute is not the mechanism | patch (bound as `[autocomplete]` on Sign in and Sign up) |
| B3 | Heading above the card on the Reset canvas; Verify email 22 -> 28 px; shipped before the BA answers | low | both are the task's own text and design note section 7 questions, not a defect of this change | reject |
| B4 / E1 | Spacing changes (24 px heading-to-banner, `$auth-intro-pull` negative margin is brittle) | low | true that Verify email banner gap grows 16 -> 24 px (in Implementation Notes); every current `.lead`/`.status` directly follows the title, so no overlap today; the fix adds selectors | reject |
| B5 / E3 | `anyComponentStyle` raised to 5 kB for every component; deferred item closed as done | low | the design note and the spec choose this deliberately (risk 2); the item asked for a global style or a deliberate budget | reject |
| B6 | `SERVER_ERROR` lives in `password-rules.ts` | low | the note leaves the name and place to the code; same string value; moving it touches several imports for no behaviour change | reject |
| B7 | Specs select `app-banner.banner-danger`; the `form-message` class assertion was deleted | low | the class is gone with the markup; the other assertions cover the banner text and role | reject |
| B8 / E4 | No tests for `aria-describedby`, focus, Show/Hide, readonly through the component | false | V reviewer found them in the sign-in, sign-up and reset specs (aria lines ~162, ~199, ~217; toggle lines ~168-176; readonly lines ~278, ~311) | reject |
| B9 | `PASSWORD_HINT` is a literal, not built from `PASSWORD_MIN_LENGTH` | low | pre-existing, moved unchanged | reject |
| B10 | `@use 'fields'` in `_auth-card.scss` unused; `.title` lost its colour; dead `.switch` on Reset and Verify email | false / low | `typography` comes from `fields`; `body` sets the ink colour; the `.switch` rule is a few bytes | reject |
| B11 | Notes: blank first line, old design notes still name `_auth-page.scss`, "copied without changes", estimate | low | the blank line is in the author's file; older notes are history; the Reset mixin swaps are the same values | reject |
| E5 | Notes say the heading is 24 px under the back arrow | low | true: the card starts 24 px under it and the heading is inside, after 16 px padding | patch (Implementation Notes reworded) |
| E6 | No Verify email spec change | low | the spec selects by element and role and passes; the 28 px heading and card look are styling, covered by the manual checks | reject |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass, none skipped; page style sizes noted.

**Manual checks (if no CLI):**
- `ng serve` at 360, 768, 1024, 1440 px and 200% zoom: Sign in, Sign up, Verify email (each phase), Reset (each phase); Show/Hide on Sign in, Sign up and Reset; sticky bar position.
