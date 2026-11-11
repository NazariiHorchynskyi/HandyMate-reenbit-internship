---
title: '1.3-T9 Add the toast component'
type: 'feature'
created: '2026-11-11'
status: 'done'
baseline_commit: '5e0816229104d8715fb0bd854332e6a0332aaf19'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story3/design-note-toast-component.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-1-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Nothing shows a short confirmation. The banner (1.2-T4) is for a condition that lasts, not for "Saved.", so later features have nothing to call.

**Approach:** Client only. `ToastService.show(message)` and an always-present live region `<app-toast-outlet>` in the signed-in layout next to the banner outlet. The toast shows 6 seconds above the action bar and the bottom navigation. The design note holds the details.

## Boundaries & Constraints

**Decisions (design note, 2026-11-10):** the service is provided in `ProviderShell`, not root, so a message never reaches the next user. `StickyActionBar` publishes its height in `--action-bar-height` on `<html>`. Desktop placement is left-aligned with the banners (author's pick). The BA/QA question "same sentence twice is announced once" is open, not blocking.

**Always:** `TOAST_DURATION_MS = 6000`; one timer, and `show` clears the previous one, replaces the toast and restarts the timer (also for the same text); `DestroyRef` clears it. The live region (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`) exists before any toast and the block is added inside it. Text only: no button, link, icon or `[role]`. DESIGN.md `components.toast`, tokens only: `ink-primary`, `ink-on-primary`, `typography.body`, `rounded.md`, padding `spacing.3` `spacing.4`, no shadow, no animation, `overflow-wrap: anywhere`. Outlet: `position: fixed`, `pointer-events: none`, `z-index` above the nav and bar (1). Below 1024 px: `page-column` width, `bottom: calc(var(--spacing-tab-bar-height) + var(--action-bar-height, 0px) + var(--spacing-4))`. From 1024 px: starts at rail width + `margin-desktop`, up to 640 px, `bottom: var(--spacing-5)`. `StickyActionBar` writes `offsetHeight` while `position: sticky`, else `0`; follows resizes (`ResizeObserver`; stays `0` if missing); on destroy removes the variable only if it was the last bar that wrote it. English (US).

**Never:** server, API, `openapi.json` or `api/generated/` changes; new npm dependencies; `providedIn: 'root'`; dismiss button, pause or animation; changes to the banner, nav, signed-out pages or later tasks' toasts; the temporary trigger left in the diff.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Show / expire | `show('Saved.')` | block with the text; still there at 5.9 s; `toast` `null` and block gone at 6 s | N/A |
| Replace | `show('A')`, later `show('B')` | one block `B`; the timer of `A` does not hide it; `B` lasts 6 s from its own call | N/A |
| Same text twice | `show('Saved.')` twice | one block, timer restarts (read once by a screen reader, accepted) | N/A |
| Change of screen | `show`, then navigate inside 6 s | still shown; gone 6 s after the call | N/A |
| Shell destroyed | Sign out or expiry with a toast | timer cleared, block gone | N/A |
| Outside the shell | `show` on a signed-out page | no service | `NullInjectorError`, by design |
| Action bar | sticky (< 1024 px) / static / none | variable = height / `0` / unset | no `ResizeObserver`: `0` |
| Two bars | new page's bar writes, then the old bar is destroyed | keeps the new value | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/shared/ui/toast/toast.service.ts` (+ spec) -- new `@Injectable()` service, `TOAST_DURATION_MS`, `show`, read-only `toast` signal `{ id, message } | null`.
- `src/client/src/app/shared/ui/toast/toast-outlet.ts`, `toast-outlet.scss` (+ spec) -- new; the host is the live region, `@if (toast())` adds the block, `OnPush`. Model on `shared/ui/banner/banner-outlet.ts` and `banner.scss` (mixins `page-column`, `desktop-up`, `typography('body')`).
- `src/client/src/app/layout/provider-shell/provider-shell.ts` (+ `provider-shell.spec.ts`, which has `openMore`/`answerMe`/`settle`) -- add `ToastService` to `providers`, `<app-toast-outlet />` after `<app-banner-outlet />`, update the doc comment.
- `src/client/src/app/shared/ui/sticky-action-bar/sticky-action-bar.ts` (+ spec; `.scss` unchanged) -- observer effect and owner check; the spec stubs `ResizeObserver` and `offsetHeight` (jsdom has neither).
- Tokens already exist (`--spacing-tab-bar-height`, `--spacing-rail-width`, `--spacing-margin-desktop`, `--spacing-content-max`, `--color-ink-*`, `--rounded-md`).
- Do not touch: banner files, `main-nav`, `src/server`, `api/`, signed-out pages.

## Tasks & Acceptance

**Execution:**
- [x] `shared/ui/toast/toast.service.ts` (+ spec) -- fake-timer tests: shows, hides at 6 s (not 5.9), replace, same text restarts, destroy clears the timer
- [x] `shared/ui/toast/toast-outlet.ts`, `.scss` (+ spec) -- live region with the three attributes before any toast, text, no `button`/`a`/`[role]`, next toast replaces the block
- [x] `layout/provider-shell/provider-shell.ts` (+ spec) -- provider and outlet; toast survives a change of screen (`RouterTestingHarness`, `ProviderShell`, two child screens) and is gone 6 s after the call
- [x] `shared/ui/sticky-action-bar/sticky-action-bar.ts` (+ spec) -- variable follows height, `0` when not sticky, last-writer removal, no `ResizeObserver`
- [x] design note -- status and actual time

**Acceptance Criteria:**
- Given a rule above, when it is deliberately broken (timer not cleared on replace, live region inside the `@if`, owner check removed), then at least one test fails.
- Given Docker Compose and a temporary trigger (button on More calling `show`, temporary `<app-sticky-action-bar>`), when checked at 360, 600 and 1024 px, then the toast is 16 px above the bar and the bar above the navigation (360, 600), and at the left of the content beside the rail (1024); it disappears after 6 s (stopwatch); a second tap replaces the text at once; long text wraps; navigating inside 6 s keeps it; the DOM and accessibility tree show `role="status"`, `aria-live="polite"`.
- Given the diff, then the trigger and temporary bar are gone and `openapi.json` is untouched.

## Implementation Notes

- The host of `<app-toast-outlet>` is the live region and `z-index` is 2 (the nav and the bar are 1). `StickyActionBar` publishes in `afterNextRender` and observes its host with `box: 'border-box'` (added after review, to match `offsetHeight`).
- Deliberate breaks: timer not cleared on replace fails 3 tests; live region inside the `@if` fails 4; owner check removed fails 1.
- **The browser check ran on `ng serve`, not in Docker Compose** (Docker Desktop was not running, so the acceptance criterion's stack was not used). At 360 and 600 px the toast was 16 px above the bar and the bar directly above the navigation (`--action-bar-height` 81 px); at 1024 px it was at x = 128, 640 px wide, 24 px from the bottom; it went away after 6.01 s, a second `show` replaced it, long text wrapped, and it stayed across a navigation. The temporary route, buttons and bar were removed. No real screen reader was used. In the hidden browser pane the `ResizeObserver` callback was late after a viewport change; not seen as a problem, not ruled out.
- The existing shell test of the banner outlet order now expects `app-banner-outlet`, `app-toast-outlet`, `router-outlet`.
- 555 tests pass; `npm audit --omit=dev` found 0 vulnerabilities; no change in `src/server`, `api/` or `openapi.json`.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-11): Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| B1/E1/E2/V1 | An older bar's observer re-claims ownership, or the newest bar is destroyed while an older one is mounted, so the variable is wrong or removed | low | the spec says "the last bar that wrote it", and the code does that; the router destroys the old screen before it activates the new one, so two bars are mounted together only in a made-up case; the fix is a registry of mounted bars | reject |
| B2 | Module-level `lastWriter` is hidden shared state and the spec does not reset it | low | every test destroys its bars, and destroying the last writer resets it; the variable is the design note's choice | reject |
| B3/E3 | The observer watches the content box while `offsetHeight` is the border box, so a padding-only change gives a stale value; no re-measure at the breakpoint | low | the breakpoint changes the width, so the observer fires, and the desktop formula ignores the variable; but `box: 'border-box'` is a one-line correction that matches `offsetHeight` | patch |
| B4 | Without `ResizeObserver` the bar publishes `0px` even when sticky | low | the spec decides this (frozen Always and matrix row); every supported browser has `ResizeObserver` | reject |
| B5/E6 | `Toast.id` changes nothing in the DOM, so the same sentence twice is not announced again | false | the frozen matrix and the design note accept it ("same text twice ... accepted", BA/QA question 1); the id is for the next `show` to be a new value | reject |
| B6/E5 | `show('')` or whitespace shows an empty dark block for 6 s | low | callers pass literal sentences; a guard adds a branch and a decision the spec does not make | reject |
| B7/E4 | `show` after the service is destroyed starts a timer that nothing clears | low | the timer fires once after 6 s on an object nobody holds; no state outlives it | reject |
| B8 | No real screen reader, no pause, text not selectable, timer runs in a hidden tab | false | each is accepted in the design note (section 5, "Not planned") and EXPERIENCE.md "Time limits"; fix would change the design | reject |
| B9/E7 | No safe-area or keyboard handling, hard-coded `z-index: 2`, a very long message taller than the screen | low | the nav does not handle safe areas either; messages are short sentences; the fixes add CSS and tokens beyond the task | reject |
| B10a | The "not provided in root" test accepts any error | low | the matrix row says `NullInjectorError`; test-only, one-line correction | patch |
| B10b/E8 | The shell "timer cleared on destroy" test reads a signal after the reset | false | if the timer were not cleared it would fire and set `toast` to `null`, and the test would fail; the service spec checks `getTimerCount()` | reject |
| B10c | Design note still says "waiting for review"; the 40 min figure is an estimate, not measured | medium | the note is a record the author keeps; fix at the end with a figure that can be backed | patch (step 5) |
| V-other | Same as B1 | low | see B1 | reject |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass, none skipped.
- `cd src/client && npm audit --omit=dev` -- expected: 0 vulnerabilities.
- `git diff --stat -- src/server src/client/src/app/api` -- expected: empty.

**Manual checks:**
- Docker Compose + browser at 360, 600 and 1024 px as in the Acceptance Criteria.
