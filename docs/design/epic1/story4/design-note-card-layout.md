
# Design Note: 1.4-T3. Switch the signed-out pages to the card layout
Story: [1.4-T3 Switch the signed-out pages to the card layout](https://github.com/Reenbit/camp-2026-mmartsinko/issues/90) (Story 1.4 "Reset a forgotten password", [#22](https://github.com/Reenbit/camp-2026-mmartsinko/issues/22)); 
Author: Andriy Kravchenko   Date: 2026-11-11

## 1. What this touches
Client only. No server, API or `openapi.json` change. No new route, no change to any form logic or text, except the heading size of Verify email.

```
src/styles/
  _auth-card.scss                     new: the `auth-card` mixin, the card layout taken from the reset page (:host, page, column, card, panel,
                                      title, lead, switch line); each page includes it once
  _auth-page.scss                     deleted (the old white-page mixin, used by Sign in and Sign up)
src/app/shared/ui/password-field/     new input `autocomplete` ('new-password' by default, 'current-password' for Sign in)
src/app/features/auth/
  shared/password-rules.ts (+ spec)   moved from sign-up/sign-up-validators.ts: PASSWORD_MIN/MAX_LENGTH, PASSWORD_HINT, the three rule
                                      messages, checkPasswordRules, isStrongPassword, passwordErrors, the password error kinds
  sign-up/sign-up-validators.ts       keeps only SignUpModel, SIGN_UP_ERROR (email + server kinds) and signUpSchema
  sign-in/sign-in-page/               html, ts, scss, spec: <app-password-field>, card classes; margin-inline-start back in scss
  sign-up/sign-up-page/               html, ts, scss, spec: <app-password-field>, card classes
  verify-email/verify-email-page/     html, scss: card classes, heading 22 px -> 28 px; own copy of the old styles deleted
  reset-password/reset-password-page/ html, scss, ts import: heading and text moved into the card; card styles come from the shared place
_bmad-output/implementation-artifacts/deferred-work.md   close two items (see section 5)
```
Not touched: `app-banner`, `app-sticky-action-bar`, `app-field-error`, `ProviderShell`, services, routes, guards.

The new look, on all four pages: grey page (the `body` background), one white card with a thin border and rounded corners. Inside it: the heading (28 px, `headline`), the short text, the fields and the "New here?" / "Already have an account?" line. Desktop (1024 px and up): the button is inside the card. Phone and tablet: the sticky bar stays at the bottom of the screen, outside the card, as now.

## 2. Data flow
No data flow changes: every request, validation, error text, focus move and navigation stays as in 1.3-T3, 1.3-T2 (sign-up) and 1.4-T2. What moves is markup, styles and imports.

1. **Layout (all four pages).** `main.page` > `.column` > `.card` > (`.panel` + `app-sticky-action-bar`), the class names the reset page already uses. On phone and tablet `.card` is `display: contents`, so the panel is the visible card and the bar is its sibling and can stick to the screen bottom (the trick the reset page uses today). From 1024 px `.card` gets the border, radius and padding, the panel loses its own, and the bar becomes a plain block inside. The only change against the reset page: the heading and the text are the first children of the panel, not a block above the card. Pages without a bar (Verify email "confirming") have the panel only.
2. **Password field.** Sign in and Sign up replace their input, Show/Hide button and the `visible` signal with `<app-password-field [formField]="form.password" inputId="…" [errorId]="…" [errorShown]="…" autocomplete="…" />`. Sign up also passes `hintId`, so the field points to the hint and, when shown, to the errors; its `passwordDescribedBy` computed goes. Focus on the first error, read-only while sending and the server errors under the field work through the existing `FormValueControl` contract (`focus()`, `readonly`, `touch`).
3. **Password rules.** Sign up and Reset import from `shared/password-rules.ts`. The error `kind` strings stay the same (`passwordTooShort`, …), so no test or message changes. `SIGN_UP_ERROR.server` is used by the reset page too, so it moves with the shared kinds (`PASSWORD_ERROR` and `SERVER_ERROR` in `password-rules.ts`; `SIGN_UP_ERROR` keeps `emailInvalid` and `server`).
4. **Styles.** Each of the four page stylesheets does `@use 'auth-card' as *;` and `@include auth-card;` once, as Sign in and Sign up do with `auth-page` today. Pages add only what is theirs: the field styles they use through the existing `fields` mixins (`field-label`, `field-input`, `text-action`, `button-primary`, `field-hint`) and their own extras (`.forgot` on Sign in, `.back` and `.panel` gap on Reset). `_auth-page.scss` and the copy of the same styles in Verify email are deleted; `sign-in-page.scss` uses `margin-inline-start` again.

## 3. Alternatives
### Where the shared card style lives
- **Option A: a Sass mixin in `styles/`, included in each page (what `_auth-page.scss` does).** Pros: encapsulated per component, no global class names. Cons: the CSS is copied into four component bundles; each copy counts against the 4 kB `anyComponentStyle` budget (the reset page is already at 3.94 kB); this is the problem the deferred item describes.
- **Option B: one global partial with prefixed classes (`auth-*`), included once in `styles.scss`.** Pros: one copy, no component budget pressure, the markup keeps its structure and only class names change; it is the first way out named in the deferred item. Cons: global class names (collisions, a rule can leak); page styles must beat them by specificity (component styles do, they carry an attribute selector).
- **Option C: a shared `<app-auth-card>` component with content projection.** Pros: encapsulated, one copy, the layout is a real unit. Cons: the `<form>` has to wrap both the panel and the bar, and the reset page has phases with their own focused heading, so the component needs slots, an optional back link and a heading API; much more than moving styles.

### Where the password rules go
- **Option A: `features/auth/shared/password-rules.ts`**, next to `auth-validators.ts` (the email rule moved there in 1.3-T3). Pros: the same place for both rules, nothing imports across features. Cons: one more file.
- **Option B: `app/shared/`.** Pros: visible to the whole app. Cons: the rule is auth only; the project has no `shared` code that knows an auth rule.

### Show/Hide on Sign in and Sign up
- **Option A: keep their own markup.** Pros: nothing to test again. Cons: three copies (the deferred item), and the new card layout would need the toggle styles in each page again.
- **Option B: use `<app-password-field>` with a new `autocomplete` input.** Pros: one copy; the toggle styles leave the page bundles. Cons: the sign-in and sign-up specs that click the toggle must read it through the component.

## 4. Chosen approach and why
- **Styles: A, the mixin.** It is the pattern the project already uses (`auth-page`, `fields`, `breakpoints`), keeps the styles encapsulated per component, adds no global class names and needs no change to how pages are built. The reset page's rules are moved into `styles/_auth-card.scss` as the `auth-card` mixin, not redesigned, so its look does not change. The cost is one copy of the card CSS per page bundle; it is limited by keeping the mixin to the card layout only (fields stay in the existing `fields` mixins, and the Show/Hide styles leave Sign in and Sign up with `<app-password-field>`), and the budget is checked after the move (risk 2).
- **Rules: A.** It follows the move of the email rule, and `shared/` is the folder the task names.
- **Password field: B, `autocomplete` as a typed input** (`'new-password' | 'current-password'`) **with `new-password` as the default**, so the reset page and its tests are unchanged and Sign in sets `current-password` (a wrong hint makes the browser offer to generate a password on Sign in).
- **Heading:** one `headline` (28 px) in the shared style; Verify email gets bigger on purpose, as the task says.

## 5. Risks and impact
1. **Blast radius: all four signed-out pages change at once.** A mistake in the shared style shows everywhere. Mitigation: the reset page's rules are copied first without changes, then the other pages switch one by one, with the check below after each.
2. **Component style budget (4 kB warning per page).** The mixin is compiled into every page, and the reset page is at 3.94 kB today. The card moves out of the reset page's own rules into the mixin but still lands in its bundle, so Reset gets no headroom from this task; Sign in and Sign up gain it (their Show/Hide styles go to `<app-password-field>`), and Verify email loses its copy. After the move the sizes are read from `ng build`. If a page is over 4 kB, the fix is a deliberate raise of `anyComponentStyle` `maximumWarning` in `angular.json` (e.g. 5 kB) with a comment saying why, not squeezing rules (the deferred item names this as the other way out). The restored `margin-inline-start` in `sign-in-page.scss` costs about 50 bytes and must fit too. **Result:** Reset 4.12 kB, Sign in 3.72 kB, Sign up 3.67 kB, Verify email 2.25 kB; only Reset was over, so `maximumWarning` is now 5 kB, with a comment in `angular.json`.
3. **Four copies of the card CSS.** A later change of the card must be made once in the mixin, but is compiled four times; a page that adds a rule with the same selector as the mixin overrides it in its own bundle only. Pages add only their own extras, and no page repeats a card rule.
4. **Tests that read the old markup.** Sign-in, Sign-up and Verify email specs query `.title`, `.toggle` and the old classes; they must follow the new classes and the component. Behaviour assertions stay as they are.
5. **Verify email heading grows 22 -> 28 px.** Long headings ("Confirming your email…", "We couldn't check your link") must wrap without horizontal scroll at 360 px and at 200% zoom.
6. **Sticky bar.** The bar must stay outside the card on phone and tablet; if the wrapper is not `display: contents`, it sticks inside the card only. Checked at 360, 768 and 1024 px (the switch point), and with the on-screen keyboard height not changing the bar (as now).
7. **Autofill.** `autocomplete="current-password"` on Sign in and `new-password` on Sign up and Reset must still be set on the inner `<input>` (the host attribute does not reach it, as for `id`).
8. **Deferred items closed.** In `deferred-work.md`: (a) "Move the shared signed-out page layout … into global styles, or set a deliberate component style budget … then restore `margin-inline-start`" (done by this task with one shared `auth-card` mixin and a budget check, not global styles; the entry is closed with that note); (b) "Move Sign in and Sign up to the shared `<app-password-field>` and update the 'until Story 1.4 adds its route' comment above `RESET_PASSWORD_PATH`" (done; the comment in `sign-in-page.ts` is rewritten, because `/reset-password` exists). Other items stay.
9. **Other notes to update:** the Show/Hide and `auth-page` lines of `epic-1-context.md` and the "Not touched" and "Third copy" lines of the 1.4-T2 note, which are true no more.
10. **Verified by:** `npm run check` (lint, unit tests, build; the four page style sizes noted, no budget warning or a deliberate raise, risk 2); the updated page and password-field specs (the `autocomplete` input and its default); a test that Sign in's input has `current-password`; the shared password-rule spec moved from `sign-up-validators.spec.ts`; a search showing no `auth-page` left. Manual on `ng serve` at 360, 768, 1024 and 1440 px and 200% zoom: all four pages (Verify email in each phase), the card, the bar position, no horizontal scroll, Show/Hide on Sign in, Sign up and Reset.

## 6. Technologies
Angular 22, Signal Forms, SCSS with the existing tokens and mixins, Vitest. No technology outside the approved list.

## 7. Questions for the BA/QA intern
1. **Phone and tablet:** the heading and text inside the card (a bordered white card on the grey page, as on desktop) on Sign in, Sign up and Verify email, and the button on the bar at the bottom. Is that what the canvas shows for those artboards? The reset canvas puts the heading above the card on phone; the task says to move it in.
2. **Verify email, "confirming":** no button, so the card holds only the heading and the status line. Is that right?
3. **Heading size on Verify email:** 28 px instead of 22 px, as the task says. The VerifyEmail artboards show 22 px; should the canvas be updated?

## 8. Estimate
**2 hours:** the shared mixin and the reset page 0.5 h; the other three pages and the markup 0.5 h; `<app-password-field>` input and Sign in/Sign up 0.5 h; the password rules move 0.15 h; specs and the check at four widths 0.25 h; the notes (deferred work, epic context) 0.1 h.
