# Design Note: add the toast component (1.3-T9)
Story: [1.3-T9 add the toast component](https://github.com/Reenbit/camp-2026-mmartsinko/issues/32) (Story 1.3 "Sign in, sign out and session handling")
Author: Andriy Kravchenko   Date: 2026-11-10
Status: implemented and reviewed on branch `task/add-the-toast-component`; `npm run check` passes (555 tests); the three widths checked in the browser on `ng serve`, not in Docker Compose (Docker was not running); a local commit, no PR yet.

## 1. What this touches
Client only, no server change. Nothing shows a short confirmation today; the banner (1.2-T4) is for a condition that lasts, not for "Saved.". After this task any signed-in feature calls `toast.show('Saved.')` and the message appears for 6 seconds above the bottom navigation and the sticky action bar.
- `shared/ui/toast/toast.service.ts` (new): `ToastService` with `show(message)` and a read-only signal `toast` (`{ id, message } | null`). One timer of `TOAST_DURATION_MS` (6000). A new `show` replaces the toast on screen and restarts the timer. The service is not `providedIn: 'root'`.
- `shared/ui/toast/toast-outlet.ts` (new): `<app-toast-outlet>`. An always present live region (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`) that holds the dark block while there is a toast. Text only: no button, no link, no icon.
- `layout/provider-shell/provider-shell.ts`: `providers: [CurrentUserService, EMAIL_UNVERIFIED_BANNER_SOURCE, ToastService]` and `<app-toast-outlet />` next to `<app-banner-outlet />`.
- `shared/ui/sticky-action-bar/sticky-action-bar.ts`: publishes its height in the CSS variable `--action-bar-height` (section 2, step 5), so the outlet can sit above it.
- Not changed: the banner, the nav, the server, the signed-out pages (no outlet there), the real toasts of later tasks ("Saved.", "Estimate E-0001 sent…", "Welcome back…"). Each feature adds its own `toast.show(...)` call.

## 2. Data flow
1. A feature injects `ToastService` and calls `show(message)`. The service sets `toast` to `{ id: next, message }` and starts a `setTimeout(…, TOAST_DURATION_MS)`; before that it clears the timer of the toast it replaces.
2. When the timer fires, `toast` becomes `null` and the block disappears. Nothing else removes it: the user cannot dismiss it, and it holds no action (UX-DR14, EXPERIENCE.md "Toasts hold no actions, so missing one loses nothing").
3. `<app-toast-outlet>` reads `toast()`. The live region is in the DOM from the start and empty; the block is added inside it when there is a message. Screen readers announce a change inside a region that already exists, so the sentence is read politely, without interrupting what is being read.
4. The service lives in `ProviderShell`, which stays while the user moves between signed-in screens. So a toast shown just before a navigation is still there on the next screen. When the shell is destroyed (Sign out, expired session) the service is destroyed with it: its `DestroyRef` clears the timer and the message is gone, so nothing is left for the next user.
5. Placement. The outlet is `position: fixed`, out of the flow, with `pointer-events: none`, so taps and clicks go through to the page below.
   - Below 1024 px: the same column as the page and the banners (`page-column`, 640 px content, centred), with `bottom: calc(var(--spacing-tab-bar-height) + var(--action-bar-height, 0px) + var(--spacing-4))`: 16 px above the action bar, which is above the bottom navigation.
   - 1024 px and up: starts at `var(--spacing-rail-width) + var(--spacing-margin-desktop)`, the left edge of the banners, up to 640 px wide, `bottom: var(--spacing-5)` (24 px). The action bar is not sticky here and the navigation is the rail, so there is nothing to clear.
   - `StickyActionBar` observes its own host with a `ResizeObserver` and writes `--action-bar-height` on `document.documentElement`: its `offsetHeight` while it is `position: sticky` (below 1024 px), `0` otherwise. On destroy it removes the variable only if it was the last bar that wrote it, so the old page leaving after the new one has arrived does not reset the new value.
6. Look (DESIGN.md `components.toast`, UX-DR14): `ink-primary` background, `ink-on-primary` text, `typography.body` (18 px), `rounded.md`, padding `spacing.3` `spacing.4`, no shadow. Long sentences wrap (`overflow-wrap: anywhere`, as in the banner). No animation: the toast appears and disappears, so there is nothing for `prefers-reduced-motion` to reduce.

## 3. Alternatives
- How the toast learns where to sit above the action bar. A CSS variable written by the bar (chosen): the bar knows its own height, so it is right with no bar, with a taller bar, and with a larger font or browser zoom; cost: `StickyActionBar` gets a small effect, and a global variable on `<html>` (one bar per screen). A fixed number (the toast always above "navigation + 81 px"): simplest, but wrong as soon as the bar changes height (the sizes are in `rem`, so zoom changes it) and a gap on screens without a bar. The toast inside `main.content` as `position: sticky` after the page: no JS, but it sits at the same viewport edge as the bar and covers it; fixing that needs padding on every page. A service signal that the bar fills: testable, but every page that moves the bar would need the same wiring as the variable, with more code.
- Where the service lives. In `ProviderShell` (chosen), like `CurrentUserService` and the banner sources: it is created and destroyed with the signed-in user, so a message can never reach the next user. In root: callable from anywhere, but it would outlive the shell and show "Estimate sent to linda@…" to the next person who signs in. Cost of the choice: `toast.show()` works only on signed-in screens; calling it elsewhere throws `NullInjectorError`, which is a loud failure, not a silent one. A toast that must survive Sign out ("You signed out") is not possible; the task puts the outlet in the signed-in layout.
- How the announcement is made. An always present live region (chosen): the reliable way, because a region inserted together with its text is often not announced. A `role="status"` on the block itself, as the banner does: fine for the banner (it is there when the page opens), unreliable for something that appears on a click.
- Where the toast sits on desktop. The artifact "Toasts · tablet and desktop" draws three: centred, left-aligned and bottom-right. Left-aligned (chosen): it shares the left edge of the banners and the page, so the eye does not travel. Centred and bottom-right are the same code with another `inset-inline`. The team said desktop placement does not matter, so this is the author's pick.

## 4. Chosen approach and why
The first option of each choice: a height variable from the action bar, the service in the shell, an always present live region, and left-aligned on desktop. They reuse what exists (the shell's providers, `page-column`, the tokens), keep the toast out of the page's layout, and add two small files and one small effect.

## 5. Risks and impact
- The nav and the action bar both have `z-index: 1` and `position: sticky` at the bottom edge, and the action bar comes later in the DOM. No signed-in screen has an action bar yet (More has none; the bars are on the sign-in, sign-up and verify pages, which have no navigation), so how the two sit together inside the shell has never been seen. The toast formula assumes the design: the bar above the navigation. If the temporary trigger shows the bar covering the navigation, that is a layout fix for the first signed-in screen with a bar, not for this task; it will be reported, not hidden.
- The same sentence shown twice in a row is announced once: the text of the region does not change, so the screen reader stays silent. The timer does restart for people who see the screen. Accepted: the user has just heard it (question 2).
- The toast covers the bottom of the page for 6 seconds on a phone, as designed. `pointer-events: none` keeps the controls under it usable; the cost is that its text cannot be selected.
- `--action-bar-height` is written on `<html>`, so it is global. If two bars were ever mounted at once during a navigation, the owner check keeps the newest value. Tests keep the order.
- jsdom has no layout and no `ResizeObserver`: the action bar test uses a stub observer and a set `offsetHeight`, and its code works when `ResizeObserver` is missing (variable stays `0`). Real heights are checked in the browser.
- The toast disappears after 6 seconds and has no pause. EXPERIENCE.md accepts this ("Time limits": toasts hold no actions, so missing one loses nothing). The rule that follows for features: never put a required step, or the only copy of an important fact, into a toast.
- The signed-in layout is the only place with an outlet. A feature that calls `show` from a signed-out page (sign-in, sign-up) gets the `NullInjectorError` described in section 3 ("Where the service lives"), which is why the expired-session message is a banner, not a toast.
- 1.3-T8 (#78) and 1.3-T4 are merged; the shell already provides `CurrentUserService`, so the route tests that open it keep answering `GET /api/me` (`answerMe`).

Blast radius: the signed-in layout and one shared component (`StickyActionBar`); two new files.

## 6. How it will be verified
- Vitest, `ToastService` (fake timers): `show` sets the message, and after 6 s `toast` is `null` (not before: at 5.9 s it is still there); the next `show` replaces the message and the timer starts again, so the first call's timer does not hide the second toast; the same text twice restarts the timer; the timer is cleared when the service is destroyed.
- Vitest, `ToastOutlet`: shows the text; the live region exists with `role="status"`, `aria-live="polite"` and `aria-atomic="true"` before any toast; the block has no `button`, `a` or `[role]` that acts; the next toast replaces the text, not adds a second block.
- Vitest, across a change of screen (`RouterTestingHarness` with `ProviderShell` and two child screens): `show` on screen one, navigate to screen two, the toast is still there, and gone 6 s after the call.
- Vitest, `StickyActionBar`: with a stub `ResizeObserver` the variable follows the height; it is `0` when the bar is not sticky; on destroy it is removed only by the last bar that wrote it. Deliberate breaks for each rule (timer not cleared, region inside `@if`, owner check removed).
- Before the PR: `npm run check` (format, lint, test, build); `openapi.json` untouched.
- Manual check in Docker Compose at 360, 600 and 1024 px, with a temporary trigger (a button on More that calls `show`, and a temporary `<app-sticky-action-bar>` on that screen; both removed before the merge, and the diff is checked for them): the toast sits 16 px above the action bar and the action bar above the navigation (360 and 600), at the left of the content beside the rail at 1024; it disappears after 6 s (stopwatch); a second tap replaces the text at once; a longer text wraps; navigating to another screen inside 6 s keeps it; the announcement is checked in the accessibility tree and in the DOM (`role="status"`, `aria-live="polite"`). Not planned: a real screen reader (NVDA, VoiceOver), see question 1.

## 7. Technologies and questions for the BA/QA intern
Nothing new: Angular 22 signals and DI, `ResizeObserver`, the design tokens, Vitest.

### Questions for the BA/QA intern
1. The same sentence twice in a row (two quick "Saved.") is read once by a screen reader, while the timer restarts. Is that acceptable?

## 8. Estimate
**2 hours**  the service and the outlet are small, but the action bar change, five tests plus the action bar tests, and a manual check at three widths with a temporary trigger take the time.

Actual time: the coding agent's implementation run took about **9 minutes** (code, tests, deliberate breaks, browser check at 360, 600 and 1024 px), followed by a review round of three reviewers and one patch round of about 1 minute, on 2026-11-11, against 2 hours estimated. Measured from the agent runs; the author's own time for review is not included.
Browser check: done on `ng serve` (Docker was not running) with a temporary route and a temporary `<app-sticky-action-bar>`, both removed. The toast was 16 px above the bar at 360 and 600 px, the bar directly above the navigation, the toast at x = 128 (rail 96 + 32), 640 px wide and 24 px from the bottom at 1024 px; it disappeared 6 s after the call, a second tap replaced the text, the long text wrapped with no horizontal scroll, and navigating inside 6 s kept it. Not checked: Docker Compose, a real screen reader.
