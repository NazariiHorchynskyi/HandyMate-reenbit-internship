# Design Note: 1.2-T7. Bottom navigation menu and the More screen

Story: [Add navigation bottom menu that was agreed with the client, create "More" screen component with empty parameter list](https://github.com/Reenbit/camp-2026-mmartsinko/issues/30)
Author: Andriy Kravchenko   Date: 2026-11-09

## 1. What this touches

Client only. No server, API or `openapi.json` changes.

- A new signed-in layout (the shell) with the navigation and the banner outlet; `app.routes.ts` gets a route `''` that loads it, and the `<app-banner-outlet />` moves there from `app.html`.
- `PROVIDER_ROUTES`: the one list of signed-in screens and their tabs.
- `<app-main-nav>`: the tabs, as a bottom bar or a left rail.
- The More screen with its own route, in `features/more`.
- The `more` and `chevron-right` icons in the shared icon component (and a `--icon-stroke-width` variable for the heavier active line).

Not in scope: the header with the Notifications bell and Back (Story 1.6), the Jobs, Calendar and Customers screens, the More rows (1.7–1.9), and the real signed-in check (`authGuard` of 1.3-T2, not on this branch).

## 2. Data flow

**Agreed with the client** (meeting 2026-11-05, D1): a bottom tab bar Jobs · Calendar · Customers · More, no hamburger menu; highlight the active tab. The screen style A or B is still open and does not affect the bar. Look of the bar: DESIGN.md (blue icon and label), i.e. option A of the canvas; the client has not formally chosen it.

- **Tabs.** A tab is a property of the route of its screen, so it exists only when its screen exists: the tab sits in the route's `data` (`data: { tab: { label, icon, order } }`, typed by `ProviderRoute`), and `PROVIDER_ROUTES` is a `readonly` list, with `order` 1 Jobs, 2 Calendar, 3 Customers, 4 More. The shell takes the routes that have a `tab` and sorts them by `order`. **For now only More is shown** (the issue text "show only and More" lost the word Jobs; the other screens do not exist). Each later feature adds one entry.
- **Landing.** After sign-up `/` redirects to the first existing tab in the order Jobs · Calendar · Customers · More, skipping missing ones. Now it is `/more`. It is computed from `PROVIDER_ROUTES`, so it moves to Jobs by itself.
- **Bar.** `<nav aria-label="Main">`, one `<a routerLink>` per tab: 24 px icon above a 16 px label (`aria-hidden` icon, never icon alone). `routerLinkActive` + `aria-current="page"`; the tab stays active on inner screens. Active: blue icon and label, weight 600, heavier icon stroke (not colour alone); inactive: `ink-secondary`. Contrast 6.1:1, 5.3:1 on `primary-tint`, 7.8:1.
- **Width.** One `<app-main-nav>` restyled by CSS (`desktop-up`): below 1024 px a 64 px bottom bar (`--spacing-tab-bar-height`, top border, sticky at the bottom); from 1024 px a 96 px left rail (`--spacing-rail-width`) with the active item blue on `primary-tint`. The tabs share the width equally, so a single tab fills the bar. In the DOM the nav comes first, so on desktop the focus order follows the reading order.
- **Signed-in only.** All signed-in routes are children of the shell route; sign-up and sign-in are outside it, so they never show the nav (no `@if` on the URL). When 1.3-T2 arrives the shell route gets `canMatch: [authGuard]`.
- **More.** Lazy route `/more`, `title: 'More'` (browser tab title), an `<h1>` "More". The list is data (`MORE_SECTIONS = []`); with no rows the page shows no `<ul>`, and the sentence "Nothing here yet." (question 1).

## 3. Alternatives

- **Where the tabs come from.** A: the route carries its tab (chosen): one source of truth, a tab cannot exist without a route, the order is stored in `order`. B: a static list with an `available` flag: the flag can lie. C: a multi-provider token like `APP_BANNER_SOURCES`: the route and the provider can drift.
- **Hiding the nav when signed out.** A: a shell layout route (chosen): no condition to get wrong, one place for the guard and the banner outlet. B: one nav in `app.html` with `@if (signedIn && !authRoute)`: a list of auth routes to maintain and a flash before the session is known.
- **Bar to rail.** A: one nav restyled by CSS (chosen): one set of links, no flash, the existing mixins. B: two components switched by `BreakpointObserver`: the breakpoints repeated in TypeScript, two landmarks.
- **Active tab look.** A: blue icon and label (chosen, DESIGN.md). B: a pill behind the icon, C: a 3 px bar on top: both are not in DESIGN.md; only `main-nav.scss` changes if the client picks one.

## 4. Chosen approach and why

Route-carried tabs, a shell layout route, a CSS-only bar and rail, and look A. "Only screens that exist" and "signed-in only" are then true by the structure of the routes, and later stories add a tab with one route entry. The banner outlet moves into the shell, as 1.2-T4 planned, so app-wide banners are signed-in only.

## 5. Risks and impact

- **No real session on this branch.** `/more` opens for a signed-out user until `authGuard` is added to the shell route in the merge with 1.3-T2. The page is an empty placeholder. The merge also changes `app.routes.ts` (`HomePage` is dropped).
- **One tab.** The bar with a single full-width tab looks odd until Jobs ships; it fixes itself.
- **Sticky action bar** would sit under the tab bar; solve it with the first screen that has one (Story 1.7), for example a `--bottom-bar-height` offset set by the shell.
- **200% zoom at 360 px.** Four tabs are 45 px wide, so "Customers" breaks inside the word (`overflow-wrap: anywhere`); nothing scrolls sideways.
- **Tests change.** `app.spec.ts` loses its banner test (the outlet is no longer in `app.html`; `provider-shell.spec.ts` covers it), and the sign-up test no longer asserts the URL after sign-up, because where `/` goes depends on the tabs that exist. Banners no longer show on sign-up.
- **Verification:** Vitest for the nav (tabs by `order` whatever the registration order, no tab for a route without one, `aria-current`, label and icon on every tab), the shell (no nav on `/sign-up`, `/` redirects, outlet inside), the More page (title, one `<h1>`, no `<ul>` when empty); `npm run check`; a visual and keyboard check at 360, 768 and 1440 px, including 200% zoom.

## 6. Technologies

Angular 22 (standalone, signals, OnPush, lazy routes, `routerLinkActive`), SCSS with the existing tokens and mixins, Vitest, inline SVG in `app-icon`. No new library.

## 7. Questions for the BA/QA intern

1. Empty More: only the heading, or also "Nothing here yet."? The note assumes the sentence.
2. Order Jobs · Calendar · Customers · More is from D1 and DESIGN.md. Diana Lukashchuk suggested renaming Jobs to Home; no answer is recorded. The note keeps "Jobs". Please confirm both.
3. Screen style A or B is open (waiting for Diana's written comments). It does not block this task; it matters for the More rows later.
4. Mention the look of the bar (option A) at the next client meeting, as the client has not chosen it formally.

## 8. Estimate

1 hour: `more` icon, `PROVIDER_ROUTES` and the shell route, `<app-main-nav>` (bar and rail), the shell and the banner outlet move, the More page, tests, keyboard, contrast and layout checks.
