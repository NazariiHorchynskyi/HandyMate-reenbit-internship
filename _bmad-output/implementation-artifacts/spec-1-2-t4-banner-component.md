---
title: '1.2-T4 Banner component'
type: 'feature'
created: '2026-11-07'
status: 'done'
baseline_commit: '71545f38db5418e283bfdfd7da7585d027fa58d6'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story2/design-note-banner-component.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The client has no shared banner (UX-DR13). Every later banner (email not verified, couldn't save, trial, past due, Read-only, cancelled Job) needs one, and sign-up uses a feature-local danger message in the meantime.

**Approach:** Build what the design note describes: a presentational `<app-banner>` (four variants, projected sentence, at most one button or link action, busy state, `status`/`alert` role, `focus()`), plus app-wide banners derived from state: an `AppBanner` type, a multi-provider `APP_BANNER_SOURCES` token of `Signal<AppBanner | null>`, and `<app-banner-outlet>` in `app.html`. The sign-up form message is replaced with the banner.

## Boundaries & Constraints

**Always:** standalone OnPush components with signal inputs/outputs; existing tokens, `text-action` mixin, `app-icon` and `app-spinner`; colours per variant from the design note table (text always `ink-primary`); icon 24 px; `{rounded.md}`, `{spacing.4}` padding; the action wraps under the sentence when there is no room (no horizontal scroll at 360 px or 200% zoom); `<button type="button">` for `run`/`(action)`, `<a routerLink>` for links; busy = spinner + `disabled` + `aria-busy`; default role `status`; app-wide banners stacked by `priority` (higher first, stable for equal priority); one `run()` per banner at a time, busy until the promise settles (resolved or rejected); a rejected `run()` goes to Angular's `ErrorHandler` and the outlet keeps working (what the user sees after a failure belongs to the source's feature); English (US) copy.

**Never:** server, API or `openapi.json` changes; new npm dependencies; a dismiss/close control; imperative show/hide APIs or a banner service; real banner sources (email not verified is 1.2-T3); a signed-in layout; outer margins inside `<app-banner>` (the page places it).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Variant | `variant="warning"` | warning tint, warning icon in `warning` colour | N/A |
| Icon override | `variant="neutral" icon="alert"` | alert icon in the neutral colour | N/A |
| Button action | `actionLabel` + `(action)` | `<button>`; tap emits `action` | N/A |
| Link action | `actionLabel` + `actionLink="/x"` | `<a>` to `/x`, no button | N/A |
| No action | no `actionLabel` | icon + sentence only | N/A |
| Busy | `[busy]="true"` | spinner, `disabled`, `aria-busy="true"`; taps emit nothing | N/A |
| Alert | `announce="alert"` | host `role="alert"`; `focus()` focuses the host | N/A |
| No sources | token not provided | outlet renders nothing | N/A |
| Sources | `null`, p10, p30 | two banners, p30 first | N/A |
| Condition cleared | source signal → `null` | its banner disappears | N/A |
| Run pending | tap action with `run` | that banner busy; second tap does not call `run` again | busy ends when the promise rejects too |
| Sign-up form error | 429 / 500 / status 0 | danger banner, `role="alert"`, focused, removed on next **Create account** | as today |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/ui/icon/icon.ts` -- `IconName` union + `@switch` of inline SVG paths (24×24, stroke); add `info` and `warning`.
- `src/client/src/app/shared/ui/spinner/spinner.ts` -- `<app-spinner>`, 1em, currentColor; reuse in the busy button.
- `src/client/src/styles/_fields.scss` -- `text-action` mixin (48 px tap target); `src/styles` is on the Sass load path.
- `src/client/src/styles/_tokens.scss` -- `--color-{primary,warning,danger,neutral-chip}[-tint]`, `--color-ink-primary`, `--spacing-*`, `--rounded-md`.
- `src/client/src/app/features/auth/sign-up/form-message/` -- to delete; it shows `role="alert"`, `tabindex="-1"`, `focus()`, `margin-block-start: var(--spacing-5)`.
- `src/client/src/app/features/auth/sign-up/sign-up-page/sign-up-page.{html,ts,scss,spec.ts}` -- uses `<app-sign-up-form-message [message]>` (html line ~54), `viewChild(SignUpFormMessage)` + `afterNextRender(... focus())` (ts ~58, ~144); spec queries `app-sign-up-form-message` (~84) and checks `role="alert"` and focus.
- `src/client/src/app/app.{ts,html,spec.ts}` -- root with only `<router-outlet />`.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/shared/ui/icon/icon.ts`, `icon.spec.ts` -- add `info` and `warning` -- banner variant icons.
- [x] `src/client/src/app/shared/ui/banner/app-banner.ts` -- `BannerVariant`, `AppBanner` (`id`, `variant`, `message`, `priority`, optional `action` `{label, link}` | `{label, run}`), `APP_BANNER_SOURCES` -- the data contract features implement.
- [x] `src/client/src/app/shared/ui/banner/banner.ts`, `banner.spec.ts` -- `<app-banner>` with inputs `variant`, `icon?`, `actionLabel?`, `actionLink?`, `busy`, `announce`, output `action`, method `focus()` -- the look of UX-DR13.
- [x] `src/client/src/app/shared/ui/banner/banner-outlet.ts`, `banner-outlet.spec.ts` -- `<app-banner-outlet>`: inject sources (`optional`), filter, sort, render; per-id busy for `run` -- app-wide banners.
- [x] `src/client/src/app/app.{ts,html,spec.ts}` -- `<app-banner-outlet />` above `<router-outlet />`.
- [x] `src/client/src/app/features/auth/sign-up/sign-up-page/*`, delete `form-message/` -- use `<app-banner variant="danger" announce="alert">`, spacing moved to page SCSS; update the spec query.
- [x] `docs/design/epic1/story2/design-note-banner-component.md` -- align with anything changed during implementation.

**Acceptance Criteria:**
- Given each variant at 360, 768 and 1440 px and at 200% zoom, when a banner with a long sentence and an action renders, then nothing is cut or scrolls sideways and the action is a 48 × 48 px target with a visible focus ring.
- Given the four icon colours and the blue action on their tints, when contrast is measured, then icons are ≥ 3:1 and text ≥ 4.5:1.

## Implementation Notes

- Implemented by a subagent; `npm run check` passes (16 files, 204 tests). Contrast measured 5.24–5.75 (icons, blue action) and ≥ 15.6 (text) on all tints. A visual pass at 360/390/768/1440 px and 200% zoom found the action overflowing at ~180 CSS px and the wrapped action's focus ring touching the sentence; both fixed (action wraps, row gap `spacing-4`). At 360 px + 200% zoom long words break mid-word (recorded in the design note).

- Review patches applied (B1, B3, B8, B11, B5+E8 and E9 docs); `run()` in the outlet calls `action.run()` on the action so a method-style `run` keeps its `this`. `npm run check` passes again (204 tests). B2 deferred to `deferred-work.md`. No commit, at the user's request.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap; verification-gap: no gaps).

| # | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|
| B1 | Busy tests click an already-disabled button, so the `busyIds` guard in `run()` and the `busy()` guard in `onAction()` never run | low | jsdom drops clicks on disabled buttons; both tests pass with the guards deleted. Fix is a test-only change | patch |
| B2 | Disabling the focused action button drops keyboard focus | medium | Focus fixup moves focus to `body` when the focused button becomes `disabled`. Same pattern as the sign-up submit button and the UX rule "working buttons stay disabled", fixed by the frozen spec | defer |
| B3 | `viewChild(Banner)` takes the first banner on the sign-up page | low | Only one banner there today, but the note expects more inline banners; a template ref is a direct fix | patch |
| B4 | `AppBanner` has no `icon`/`announce` | low | Read-only lock is out of scope; no source needs them yet; adds public surface | reject |
| B5+E8 | Outlet in `app.html` has no page column, spacing, and pushes 100dvh pages past the viewport | low | Renders nothing until the first source (1.2-T3); the note already moves it in 1.3-T2. Record the constraint in the note's risks | patch (doc) |
| B6+E2 | Duplicate ids break `track` and share busy state | low | Ids are hand-picked constants; no duplicate reachable; fix adds a guard | reject |
| B7 | No shared priority constants | low | Order is an open BA question; adds public surface | reject |
| B8+E6 | `AppBannerAction` accepts `{label, link, run}`; `run` silently ignored | low | Excess-property check allows it on a non-discriminated union; `?: never` is a direct type fix | patch |
| B9 | Outlet `status` regions inserted already filled may not be announced | low | Intended: page-open banners should not interrupt; no source yet | reject |
| B10 | `linkOf()` called from the template | low | Negligible cost, no wrong output | reject |
| B11 | Disabled action still underlines on hover | low | `text-action` `&:hover` applies to `:disabled`; one-line fix | patch |
| B12 | Note omits spec files, budget size; sign-up spec does not check removal | false | "removes the form message on the next Create account" still runs via `formMessage()` (now `app-banner`); other notes do not list spec files; build has no budget warning | reject |
| E1 | NaN priority breaks sort | false | `priority` is a typed number literal per source; not reachable | reject |
| E3 | A throwing source breaks the outlet | false | A throwing `computed` is a bug in the source and fails loudly through `ErrorHandler`, which is correct | reject |
| E4 | `run()` that never settles keeps the banner busy | low | Contract is a settling promise (HTTP calls time out); fix adds a timer | reject |
| E5 | `link: ''` renders a dead button | false | Empty link is not a reachable value | reject |
| E7 | External URL in `routerLink` | low | No external link in scope; adds a branch | reject |
| E9 | Sign-up design note still lists `form-message/` | low | `design-note-sign-up-screen.md` lines 31 and 57 | patch (doc) |

## Design Notes

A source example is in the design note, section 2. The outlet keeps a `signal<ReadonlySet<string>>` of busy ids. `role` and `tabindex="-1"` are host bindings.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, tests and build all pass.

**Manual checks:**
- Temporarily render the four variants on a page (not committed) and compare 390, 768, 1440 px in headless Edge.
