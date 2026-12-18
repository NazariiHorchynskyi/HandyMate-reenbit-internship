---
title: '6.7-T2 Notifications screen, bell with a red dot, and dots on the tabs (client)'
type: 'feature'
created: '2026-12-16'
status: 'in-review'
baseline_commit: 'a34a18f758d915ab21099367f20049b72443f3a3'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story7/design-note-notifications-screen-bell-dot-and-tab-dots.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The server of 6.7-T1 creates notifications, but the Provider sees nothing: the bell only says "Coming soon", there is no Notifications screen, and the Estimates & Invoices tabs show no news.

**Approach:** Build Design Note 6.7-T2 as decided, client only: a bell with a red dot read by one `NotificationDotService`, the Notifications screen at `/notifications` that sends `POST /api/notifications` once, and red dots on the two Estimates & Invoices tabs. Layouts: `layouts/notifications/` (360 px and 200% text).

## Boundaries & Constraints

**Always:**
- **Tests first, no commits:** write the new and changed specs against stubs with final signatures, see the new ones fail on assertions, then implement. Commit nothing.
- `NotificationDotService` (`shared/notifications/`), provided by `ProviderShell` (not root, see Design Notes): `hasNew` signal; `GET /api/notifications/has-new` on every `NavigationEnd`, when the app turns visible, and every 60 s while visible (no timer while hidden); reads go through one `switchMap`; a failed read changes nothing; `clear()` sets `hasNew` to `false` and cancels a read in flight.
- Header: the bell shows only on a tab screen (`state().tab === null` and `bell()` on); name "Notifications", or "Notifications, new" with the dot (a 10 px red dot with a white ring, top right of the bell, `aria-hidden`, no number). A tap opens `/notifications` with the router state `{ notificationsFrom: <home|jobs|customers|more> }` (the URL's first segment). `NOTIFICATIONS_COMING_SOON` and the toast go.
- Notifications page (`features/notifications/`, route `notifications` in `PROVIDER_ROUTES`, `title: 'Notifications'`, no `data.tab`): header "‹ <tab label>" (`setBack`, history back, `url` the tab), no bell, `setActiveTab(<tab>)`; no state or an unknown one → "‹ Home" to `/home`, Home active. `clear()` of the header on destroy. `POST /api/notifications` **once**, from the constructor; **Try again** is the only repeat. A successful answer calls `NotificationDotService.clear()`.
- Cards (plain text, not links), as `layouts/notifications/`: "{customer} approved|rejected estimate {number} · {total}" and "… paid|rejected invoice …" (`formatCurrency`; the number never breaks); the Job title; for a rejection the comment in straight quotes on one line (BUG-031), cut by CSS (whole text in the DOM); the time in the Provider's zone against `VISIT_NOW`: "Today, 9:14 AM", "Yesterday, 6:40 PM", else "11/21/2026, 9:14 AM". Pure formatters in their own file.
- States by `ScreenState` (`errorLook="centered"`): loading skeleton; empty with the bell icon, "No new notifications." and "We'll tell you when a customer replies or pays."; error "Couldn't load." / "Check your signal and try again." / **Try again**. **See all estimates & invoices** in `StickyActionBar` in every state: `/more/estimates-and-invoices` with `replaceUrl` and the state `{ from: 'notifications' }`. The light blue See all look moves from Home's stylesheet into a shared partial used by Home and Notifications; Home looks the same.
- Home: remove `setBell(false)` (the bell comes back, with the dot).
- Estimates & Invoices: `GET /api/estimates-and-invoices/news` once when the page opens; a red dot (`aria-hidden`, tab named "Estimates, new" / "Invoices, new") on each tab with news. Each time a tab is shown (the one it opens on and each switch): `POST …/{tab}/seen` and the dot goes at once. A failed `news` or `seen` shows nothing. No dot on More or the bottom menu. Opened with the state `{ from: 'notifications' }` the back is `{ label: 'More', url: '/more', alwaysUrl: true }`; otherwise the shell's default.

**Never:**
- change the server, `openapi.json` or `api/generated/` (`npm run api:generate` must leave no diff);
- make a card a link or a button, show a number on the bell, or call `POST /api/notifications` from a resolver, guard or timer;
- add packages; import one feature from another; write real people's names.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Bell dot | `hasNew` true / false / no answer yet | dot + "Notifications, new" / none / none | a failed read keeps the last value |
| Bell scope | Home, Jobs, Customers, More / My Items, Account, Estimates & Invoices, Archived customers | bell / none | N/A |
| Refresh | `NavigationEnd`; back from hidden; 60 s visible; 60 s hidden | one read each; none while hidden | N/A |
| Stale read | `has-new` in flight, then the `POST` answers | `hasNew` false and stays false | N/A |
| Open | bell on Jobs / reload at `/notifications` | "‹ Jobs", Jobs active / "‹ Home", Home active | N/A |
| List | 4 cards from the layouts | the sentences, Job, quoted comment, times as above | N/A |
| One call | page opens | exactly one `POST` | N/A |
| None | `notifications: []` | empty state, See all pinned | N/A |
| Read fails | error | centred error, See all pinned; Try again sends one more `POST` | no `clear()` |
| See all | tap | `/more/estimates-and-invoices`, no Notifications entry, "‹ More" to `/more`, More active | N/A |
| Tab dots | `news` `{estimates:false, invoices:true}`, opens on Estimates | Invoices dot; `seen` for `estimates`; tap Invoices: `seen` for `invoices`, dot gone | failed `news`: no dots; failed `seen`: ignored |

</frozen-after-approval>

## Code Map

- `src/client/src/app/layout/provider-shell/screen-header/screen-header.{ts,spec.ts,testing.ts}` -- bell: add the dot and the name, `tab === null` rule, `showNotifications` navigates; drop `ToastService` and `NOTIFICATIONS_COMING_SOON` and their tests; `headerBell` helper stays. `screen-header.service.ts` not changed.
- `layout/provider-shell/provider-shell.ts` (+ spec) -- add `NotificationDotService` to `providers`; replace the "Coming soon" test. `provider-routes.ts` (+ spec) -- the `notifications` route before `more`, via `loadComponent`.
- `shared/notifications/` (new) -- `notification-dot.service.ts`; `notifications-origin.ts` (`NOTIFICATIONS_FROM_KEY`, `notificationsStateOf(tab)`, `notificationsTabOf(state)` → `{ path, label }`, default Home); `shared/` never imports `layout/`.
- `features/notifications/` (new) -- `notifications-page/`, `notification-card/`, `notification-text.ts` (sentence, time; pure), `notifications.service.ts` (`NotificationsClient.readNotifications`), `notifications.testing.ts`.
- `features/home/home-page/home-page.{ts,scss,spec.ts}` -- remove `setBell(false)`; `.see-all` moves to `src/client/src/styles/_see-all.scss` (mixin) used by both.
- `features/estimates-and-invoices/` -- `estimates-and-invoices-page.{ts,html}` (news read, `seen`, back from the state), `document-tabs/` (`news` input, dots, names), new `tab-news.service.ts` (`EstimatesAndInvoicesClient.getEstimatesAndInvoicesNews`, `markEstimatesAndInvoicesTabSeen`), spec helpers.
- Reuse: `shared/ui/{screen-state,load-error,sticky-action-bar,icon}` (icon `bell` exists), `shared/time/visit-now.ts` (`provideVisitNow()`, `VISIT_NOW`), `shared/formatting/{currency,date,time}`, `shared/documents/customer-link/customer-version-watch.ts` (timer pattern), `shared/history/return-target.ts`.
- `shared/url-search/url-search.ts` -- a replacing search write keeps the entry's router state (`{ from: 'notifications' }`).
- `src/server/ServiceProvider.Api/Dto/NotificationsResponse.cs`, `openapi.json`, `api/generated/api-client.ts` -- `Total` as a strict JSON number, so the client types it `number` (see Spec Change Log).
- Bell tests to change: `invoice-page.spec.ts`, `job-page`, `home-page.spec.ts`, `estimate-page`, the More-tab screens' specs that expect a bell. `.claude/rules/client.md` -- folder descriptions.

## Tasks & Acceptance

**Execution:**
- [x] `shared/notifications/*`, `features/notifications/*`, `features/estimates-and-invoices/tab-news.service.ts`, `layout/.../provider-routes.ts` -- stubs with the final signatures -- so the specs compile.
- [x] `notification-dot.service.spec.ts`, `notification-text.spec.ts`, `notification-card.spec.ts`, `notifications-page.spec.ts`, `screen-header.spec.ts`, `provider-shell.spec.ts`, `provider-routes.spec.ts`, `home-page.spec.ts`, `document-tabs.spec.ts`, `estimates-and-invoices-page.spec.ts` -- new and changed tests for the matrix and boundaries (fake time for the timer and visibility); run them, see the new ones fail -- tests first.
- [x] `notification-dot.service.ts`, `notifications-origin.ts`, `notification-text.ts` -- implement.
- [x] `screen-header.ts`, `provider-shell.ts`, `provider-routes.ts` -- the bell, the dot, the provider, the route.
- [x] `notifications-page/*`, `notification-card/*`, `notifications.service.ts`, `_see-all.scss`, `home-page.{ts,scss}` -- the screen and the shared look; Home keeps its look.
- [x] `estimates-and-invoices-page.*`, `document-tabs/*`, `tab-news.service.ts` -- the dots, `seen`, the back from Notifications.
- [x] `.claude/rules/client.md` -- folder descriptions (also the "Home: no bell" and "bell" mentions).

**Acceptance Criteria:**
- Given the build, when `npm run check` runs in `src/client`, then format, lint, every test and the build pass.
- Given 360 px at 100% and 200% text, then the bell, the Notifications screen in each state, and the tab dots match `layouts/notifications/`, with nothing cut.

## Implementation Notes

- Built by a fresh implementation agent; tests first, then the build. The tests are committed with the stubs (commit "Add failing tests, stubs, design note, spec and layouts … (6.7-T2)"): the specs compile, and the new and changed tests in 12 spec files fail on assertions (158 of 4,403); the build is not committed yet. Checked against the diff since `a34a18f7`.
- Verification (rerun in the parent session): `npm run check` passes: format, lint, 219 test files (4,397 tests) and the build; two SCSS budget warnings come from files not touched. `src/app/api/generated` is unchanged.
- The visual match to `layouts/notifications/` (dot size, card layout, tab dots) is not checked in a browser: manual check.
- `ScreenHeader` injects `NotificationDotService` with `{ optional: true }` (stand-in specs need no change; the shell always provides it). `FROM_NOTIFICATIONS_STATE` and `isFromNotifications` live in `shared/notifications/notifications-origin.ts`.
- No automatic review was run (developer's instruction).

## Spec Change Log

- 2026-12-16: the "Never" rule "change the server, `openapi.json` or `api/generated/`" was relaxed by the developer for one contract fix: `NotificationResponse.Total` gets `[JsonNumberHandling(JsonNumberHandling.Strict)]`, so `openapi.json` says `type: number` and NSwag types it `number` (6.7-T1 produced a number-or-string schema that NSwag turned into an empty `Total` interface, which the cards could not format). No other server change; `npm run api:generate` leaves no diff after it.

## Review Triage Log

## Design Notes

- **Deviation from the note's wording ("root service"):** `NotificationDotService` is provided by `ProviderShell`, like `ToastService` and `CurrentUserService`. In root it would also read on the sign-in screens (a `401` with no session) and keep one Provider's dot for the next after Sign out; in the shell it dies with Sign out. A test provides `{ provide: NotificationDotService, useValue }` the same way. Header and page are inside the shell, so both get the one instance.
- The dot's red is the project's `--color-danger` token, not the mockup's #D92D20 (same role, the token keeps contrast rules in one place).

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass.
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- expected: no diff.

**Manual checks:**
- Customer rejects an estimate: within a minute Home's bell shows the dot; tap it, see the card, go back: no dot.
