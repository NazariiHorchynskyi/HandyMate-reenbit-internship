# Design Note: 1.6-T1. Shell layouts, header with bell slot, and shared screen states
**Task:** [1.6-T1 Shell layouts, header with bell slot, and shared screen states](https://github.com/Reenbit/camp-2026-mmartsinko/issues/29) (Story 1.6: "App shell: navigation, header and More menu")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-12

## 1. What this touches
Client only. No server, API, `openapi.json` or database changes.

What already exists and stays: the signed-in shell (`ProviderShell`) with the tab bar / rail (`MainNav`, 64 px bar, 96 px rail from 1024 px), the banner and toast outlets, the `StickyActionBar`, and the screen header from 1.6-T2 (the route `title` as the only `<h1>`, ← Back one level up, `chevron-left` icon). More and Jobs already have no `<h1>` of their own.

Mockups: `layouts/state_loading_360.png`, `layouts/state_empty_360.png`, `layouts/state_error_360.png` (the Jobs home in each state), and `layouts/account_360.png` for the header bar.

This task finishes the shell of Story 1.6:
- **Layout:** the shell places, in this order, the header, the banner outlet, the content and the sticky action bar, the same way at every size; the tab bar below 1024 px, the rail from 1024 px; no sideways scrolling at 360 px or at 200% zoom. The navigation's place in the DOM follows the reading order: first on desktop (rail), last below 1024 px (tab bar). A page's `<app-sticky-action-bar>` sits above the tab bar, not under it. The page behind the content stays Subtle grey (`surface-subtle`), the app background in DESIGN.md; content sits on it in white cards.
- **Navigation:** the active tab is blue, with a heavier icon line and a light-blue oval (56 × 32 px, `primary-tint`, fully rounded) behind its icon, the same on the tab bar and the rail (the rail's tinted block around the whole item goes). The label keeps its 400 weight, so the words do not shift when the tab changes.
- **Header:** a white bar with a bottom border on every screen (as `account_360.png` and the state mockups). The title has the same `title` size on every screen, the Jobs home included. ← Back goes to the previous screen through the browser history, and to the screen's tab when the screen was opened directly; the Notifications bell on the right (24 px icon, 48 px target, accessible name "Notifications"), which shows the toast "Coming soon" until Epic 4. A `bell` icon is added to the icon set; Back keeps `chevron-left`.
- **Shared screen states:** a new `shared/ui` component that every screen uses for:
  - loading: nothing for 300 ms, then the screen's skeleton;
  - empty: centred, an optional icon in a grey circle, an optional bold title, one sentence, at most one action;
  - error: the shared `danger` banner with the screen's message and **Try again**, and an optional grey line under it;
  - content.

  Each screen sets its own texts; the error message defaults to "Couldn't load. Check your connection.". A skeleton block (`surface-sunken`, `rounded.sm`, a shimmer that is off with reduced motion) builds the loading shapes.
- **Jobs home placeholder** uses the states component for its greeting, so loading and Try again can be checked in the browser. It keeps the default error message and a two-line skeleton until the real Jobs list (sub-tabs, cards, rows in the mockups) arrives with Epic 4.

Files (`src/client/src/`):
- `app/layout/provider-shell/provider-shell.ts`, `.scss`, `.spec.ts`: nav before or after the content by screen size; content as a grey (`surface-subtle`) column that fills the height; the bottom offset for the action bar.
- `app/layout/provider-shell/main-nav/main-nav.ts`, `.scss`, `.spec.ts`: the oval behind the active tab's icon.
- `app/layout/provider-shell/screen-header/screen-header.ts`, `.scss`, `.spec.ts`: the white bar on every screen, Back by history with the tab fallback, the bell.
- `app/layout/provider-shell/app-history.service.ts` (new) and its spec: knows whether the current history entry has an in-app entry before it.
- `app/layout/provider-shell/viewport.service.ts` (new) and its spec: an `isDesktop` signal from `matchMedia('(min-width: 1024px)')`.
- `app/shared/ui/screen-state/` (new): `<app-screen-state>`, its template marker directives and tests.
- `app/shared/ui/skeleton/` (new): `<app-skeleton>`, a sunken block for building a skeleton shape.
- `app/shared/ui/icon/icon.ts`: the `bell` icon.
- `app/shared/ui/sticky-action-bar/sticky-action-bar.scss`: sticks above the tab bar inside the shell.
- `app/features/jobs/jobs-page/*`: the greeting inside `<app-screen-state>`; the page starts 16 px below the header bar.
- `app/features/more/more-page/more-page.scss`: the page starts 16 px below the header bar.
- `styles/_breakpoints.scss`: a comment that `viewport.service.ts` repeats the 1024 px value.

Not in scope: two-column screens and sheets turning into dialogs (with the screens that use them), the bell's count badge and the P-04 Notifications screen (Epic 4), the Jobs sub-tabs, cards and rows of the state mockups (Epic 4), each screen's own empty, loading and error texts (from the EXPERIENCE.md Provider surfaces table, when that screen is built), the "Saved" / "Saving…" header text for drafts (Epic 4), new More rows (1.7, 1.8, 1.9).

## 2. Data flow
**Layout:**
1. When the shell starts, `ViewportService` reads `matchMedia('(min-width: 1024px)')` and listens for its `change` event. `isDesktop` is `false` up to 1023 px and `true` from 1024 px, the same edge as the SCSS `desktop-up` / `below-desktop` mixins. Browser zoom changes CSS px, so 200% zoom on a 1440 px screen gives the tablet layout.
2. The shell renders `<app-main-nav>` before `<main>` when `isDesktop`, and after it otherwise. The CSS (media queries, as today) draws the rail on the left or the bar at the bottom. Focus order: rail, header, banners, content, action bar on desktop; header, banners, content, action bar, tab bar below 1024 px.
3. `<main>` is a column that fills the viewport height: header, banner outlet, toast live region, the routed screen. A screen puts its `<app-sticky-action-bar>` last, so it is at the bottom of a short screen, and below 1024 px it sticks to the top of the tab bar (`inset-block-end` = tab bar height) while the screen scrolls. From 1024 px it is a plain block at the end of the content, as today.

**Header**, after each `NavigationEnd`:
1. Title: the resolved `title` of the deepest route (as today), in the `title` size on every screen.
2. Back is shown when the deepest route is below a tab (as today: a route with `data.tab` and at least one URL level under it).
3. `AppHistoryService` gives every in-app history entry a position: the first entry of the app gets 0, each new entry gets the previous position + 1, and a replaced entry keeps its position. The number is written into `history.state` next to the router's own state, so the browser brings it back on Back, Forward and reload.
4. Tapping ← Back: when the current position is above 0, it calls `Location.back()`, the same as the browser Back button. When it is 0 (the screen was opened from a saved link, typed in, reloaded as the first entry, or reached after sign-in with `returnUrl`), it navigates to the screen's tab (`/more` for `/more/account`) with `replaceUrl`, so the browser Back button does not return to the screen just left. A second tap before the first Back has ended does nothing, so a double tap never goes back twice and out of the app.
5. Tapping the bell shows the toast "Coming soon" (`ToastService`, provided by the shell). Nothing else happens.

**Screen states** (`<app-screen-state>`), inputs from the page:
1. The page computes `state` (`'loading' | 'empty' | 'error' | 'content'`) from its own load, for example from its `rxResource`: loading while it loads, error when it failed, empty when the value has nothing to show, content otherwise. A small pure helper does this mapping for a `Resource`, with the page's "is empty" check.
2. `loading`: the component shows nothing and starts a 300 ms timer. If the state is still `loading` when it fires, it shows the page's skeleton template (`<ng-template appScreenSkeleton>`), built from `<app-skeleton>` blocks. The wrapper has `aria-busy="true"` and the skeleton is hidden from screen readers. If the load ends earlier, the skeleton is never shown.
3. `empty` (`state_empty_360.png`): centred, the optional `emptyIcon` in a grey circle, the optional `emptyTitle` (an `<h2>`, such as "No open jobs yet"), the `emptyText` sentence and, if the page projects one, its single action (`[appEmptyAction]`). The screen's main button stays in its sticky action bar.
4. `error` (`state_error_360.png`): the shared `<app-banner variant="danger" announce="alert">` with `errorText` (default "Couldn't load. Check your connection.") and **Try again** as its action. As every banner, the message and Try again share one row when there is room (desktop) and Try again wraps under the message on a phone. Under the banner, centred, the optional `errorHint` (such as "Your jobs will show here once they load."). Tapping Try again moves the focus to the component (`tabindex="-1"`, no ring), so it does not fall to the top of the page when the banner goes, then emits `retry`; the page runs the load again (`resource.reload()`), the state goes back to `loading`, and the 300 ms rule starts again.
5. `content`: the page's content template (`<ng-template appScreenContent>`). Templates are created only when their state is shown, so the content never renders with data that is not there yet.

## 3. Alternatives

### Decision 1: how the focus order follows the reading order at both sizes

#### Option A: keep the nav first in the DOM at every size (today)
- **Pros:**
  - No code.
- **Cons:**
  - Below 1024 px the tab bar is at the bottom of the screen but is reached first with Tab, before the header and the content: the focus order does not follow the reading order (WCAG 2.4.3).

#### Option B: one DOM order (header, content, nav) and the rail placed on the left by CSS grid
- **Pros:**
  - Pure CSS.
- **Cons:**
  - On desktop the rail is reached last, but the task asks for the rail first.

#### Option C: CSS `reading-flow` so the focus follows the visual order
- **Pros:**
  - One DOM order, no script.
- **Cons:**
  - Supported in Chrome only; Safari (iPhone) and Firefox ignore it.

#### Option D: the shell renders the nav before or after `<main>` from a `matchMedia` signal at 1024 px
- **Pros:**
  - The focus order is right at both sizes in every browser.
  - The same signal makes the 1023/1024 px switch testable in jsdom by stubbing `matchMedia`.
- **Cons:**
  - The 1024 px value is in SCSS and in TypeScript; they must stay equal.
  - The nav is recreated when the width crosses 1024 px (no state in it is lost).

### Decision 2: where ← Back goes

#### Option A: one level up in the route tree (today)
- **Pros:**
  - Already built; never leaves the app.
- **Cons:**
  - Not "the previous screen" once a screen can be reached from two places (a Customer card from a Job), and it adds a new history entry, so browser Back and header ← disagree.

#### Option B: always `Location.back()`
- **Pros:**
  - The same as the browser Back button.
- **Cons:**
  - Opened from a saved link, it leaves the app; after sign-in with `returnUrl` it goes to P-01.

#### Option C: `Location.back()` when the router has had an earlier navigation in this page load, else the tab
- **Pros:**
  - Simple: one check on the router.
- **Cons:**
  - Wrong after a reload (the earlier entries exist, but the router does not know them) and after "open directly → go to another tab → browser Back": header ← would then leave the app.

#### Option D: a position for each in-app history entry, kept in `history.state`; `Location.back()` above position 0, else the tab
- **Pros:**
  - The browser restores the position on Back, Forward and reload, so the check is right in all the cases above.
  - Header ← and browser Back do exactly the same thing whenever there is an in-app screen to return to.
- **Cons:**
  - A small service that writes next to the router's own `history.state`; it must keep the router's fields.

### Decision 3: the shared screen states component

#### Option A: a presentational component: `state` and text inputs, `retry` output, skeleton and content as `<ng-template>`s, plus a helper that maps a `Resource` to the state
- **Pros:**
  - Follows the `shared/ui` rule: inputs and outputs, no API calls, no knowledge of how the page loads.
  - Works with `rxResource`, a `firstValueFrom` call or any other load.
  - The templates are created only when shown.
  - The error reuses the shared `danger` banner, so it looks and wraps like every other error banner.
- **Cons:**
  - Each page writes its skeleton template and its "is empty" check.

#### Option B: the component takes the page's `Resource` and decides the state and the retry itself
- **Pros:**
  - Less code in each page.
- **Cons:**
  - Ties every screen to `Resource`; screens that load in steps (Jobs home: `/api/me`, then the profile) or combine two loads do not fit.

#### Option C: content projection with `<ng-content select>` for every state
- **Pros:**
  - The simplest template syntax.
- **Cons:**
  - Projected content is created even while it is hidden, so the content would render before its data exists.

### Decision 4: how the layout is tested at each size

#### Option A: Vitest in jsdom, with `matchMedia` stubbed at 1023 and 1024 px, checking the DOM order and the classes; sizes and sideways scrolling checked by hand
- **Pros:**
  - No new dependency; runs in the existing `npm run check` and CI.
- **Cons:**
  - jsdom has no layout: the pixel sizes, the sticky offset and "no sideways scrolling" are only checked by hand.

#### Option B: Vitest browser mode with Playwright
- **Pros:**
  - Real layout: widths, scroll width and the media queries themselves.
- **Cons:**
  - New dependencies and a browser download in CI; a change of the test setup for one task.

## 4. Chosen approach and why
1. **Decision 1: Option D, the nav before or after `<main>` from a `matchMedia` signal.**  
   **Reason:** it is the only option that gives the asked focus order (rail first on desktop, tab bar last on a phone) in every browser, and it makes the 1023/1024 px switch testable. The CSS keeps using the existing media queries; a comment ties the two 1024 px values.

2. **Decision 2: Option D, a position in `history.state`.**  
   **Reason:** the task asks for "the previous screen" with a fallback to the tab when there is no history. Only the stored position stays right after a reload and after browser Back, so header ← never leaves the app.

3. **Decision 3: Option A, a presentational component with templates and a `Resource` helper.**  
   **Reason:** it follows the `shared/ui` rule, works with every way of loading, and creates the content only when it has data. The helper removes most of the repeated code in pages that use `rxResource`. Each screen passes its own texts, so the Provider surfaces table of EXPERIENCE.md fills them in as screens are built.

4. **Decision 4: Option A, jsdom with `matchMedia` stubbed, plus the manual check.**  
   **Reason:** the logic that can break (DOM order, which side the nav is on, Back, the 300 ms rule) is covered without changing the test setup; the pixel layout is in the manual check at 360, 390, 600, 1023, 1024 and 1440 px and at 200% zoom. Browser mode can be proposed separately if layout bugs repeat.

## 5. Risks and impact
1. **Two copies of 1024 px:** if the SCSS breakpoint and `ViewportService` differ, the DOM order and the drawing disagree at one width. Both use `min-width: 1024px`; a comment in each points to the other, and the 1023/1024 px manual check covers it.
2. **Writing to `history.state`:** the router keeps its own fields there (`navigationId`, page id). The service must merge, never replace them, or browser Back could restore the wrong screen. Covered by tests for Back, Forward, a replaced entry and a double tap, and by the manual browser Back check.
3. **Back changes behaviour on Account:** today it is a link one level up; now it is a button that goes back in history. Opened from More it returns to More as before; opened directly it goes to More without adding an entry. The header and shell tests for Back are rewritten.
4. **"Keeps typed data":** going back recreates the previous screen; typed values survive only where the screen saves them (drafts, Epic 4). No signed-in screen with fields exists yet, so nothing can be lost now.
5. **Jobs home changes:** today a failed profile load shows "Welcome."; with the states component it shows the error banner "Couldn't load. Check your connection." with Try again, and a slow load shows a skeleton after 300 ms instead of an empty page. Agreed behaviour from 1.5-T2 changes. Jobs tests are updated.
6. **The look moves away from earlier designs:** the white header bar on every screen follows the state mockups. The page stays Subtle grey as in DESIGN.md and `more_options_360.png`, while the state mockups show it white; on grey, the empty state's `neutral-tint` icon circle hardly shows until an empty state sits in a white card (flat or cards style is still open with the client). The `title` size on the Jobs home goes against DESIGN.md, which asks for `headline` there and on Profit & payments (section 7).
7. **The sticky action bar inside the shell:** below 1024 px it must stick above the 64 px tab bar, and the toast must still sit above both (it reads `--action-bar-height`). No signed-in screen uses the bar yet, so this is checked with a test page in the manual check and in a shell test that only checks the order.
8. **The nav is recreated at 1024 px:** focus inside the nav is lost if the window is resized across 1024 px while a tab is focused. Rare (desktop resize or zoom); no data is lost.
9. **Skeleton shimmer:** an animated gradient; with `prefers-reduced-motion: reduce` it is a still sunken block. The animation must not cause sideways overflow at 360 px.
10. **Screen readers:** the skeleton is hidden, the wrapper is `aria-busy` while loading, and the error banner is announced (`role="alert"`) with its message and "Try again", as other error banners. After Try again the focus stays on the component, not at the top of the page. The bell and Back are the only icon-only buttons; both have `aria-label`s.
11. **Security:** no change. All screens stay behind `authGuard`.

## 6. Technologies
Nothing new is added.
- Angular – 22.2.4 (standalone components, signals, OnPush, `Router` events and route `title`/`data`, `Location`, `rxResource`, `ng-template` with `contentChild`).
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (router events, the 300 ms timer).
- SCSS – existing tokens and mixins (`title`, `surface-base`, `surface-subtle`, `surface-sunken`, `primary-tint`, `neutral-tint`, `rounded.sm`, `rounded.full`, `tap-target`, `tab-bar-height`); `prefers-reduced-motion` media query.
- Browser APIs – `window.matchMedia`, `history.state`.
- Vitest – 5.0.5, jsdom – 30.1.3 (fake timers for the 300 ms rule, a `matchMedia` stub), Angular `RouterTestingHarness`.

## 7. Questions for the BA/QA intern
- **Requirements:** DESIGN.md asks for the larger `headline` title on the Jobs home and Profit & payments; the state mockups and this task use the `title` size on every screen. Please confirm, and update DESIGN.md.

## 8. Estimate
**6 hours.**
- Layout: `ViewportService`, nav before or after the content, content column, action bar above the tab bar, 200% zoom fixes: 1 h.
- Header: `AppHistoryService` and Back with the tab fallback, the bell with the toast, the `bell` icon: 1 h.
- Screen states and skeleton components, the `Resource` helper, the Jobs home greeting: 1.5 h.
- Vitest (layout at 1023/1024, title from the route, Back cases, bell name, states with fake timers) and updating the shell, header and Jobs tests: 1.5 h.
- Project checks and the manual check in Docker Compose (six widths, zoom and large text, keyboard on More and Account, Back, slow network): 0.5 h.
