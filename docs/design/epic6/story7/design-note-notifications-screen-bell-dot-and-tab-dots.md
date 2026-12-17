# Design Note: 6.7-T2. Notifications screen, bell with a red dot, and dots on the tabs
**Task:** [6.7-T2 Notifications screen, bell with a red dot, and dots on the tabs](https://github.com/Reenbit/camp-2026-mmartsinko/issues/622) (Story 6.7: "Notifications in the app")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-16

## 1. What this touches
What the Provider sees of the notifications built on the server in 6.7-T1: the red dot on the bell, the Notifications screen, and the red dots on the Estimates and Invoices tabs. Client only, in three steps: the layouts in `layouts/notifications/`, the failing tests, then the build.

**Already there:** the four endpoints and the generated client (6.7-T1: `NotificationsClient.readNotifications`, `getHasNewNotifications`, `EstimatesAndInvoicesClient.getEstimatesAndInvoicesNews`, `markEstimatesAndInvoicesTabSeen`); the bell in the shared screen header with the "Coming soon" toast (1.6); `ScreenHeaderService` (`setBell`, `setBack`, `setActiveTab`); `LoadError` and `ScreenState`; `StickyActionBar`; the light blue See all jobs on Home; `VISIT_NOW` and the date and time formatters; the Estimates & Invoices page and its tabs (4.13, 5.5).

**Changes:**
- `features/notifications/` (new): the Notifications page, its card, the pure sentence and time formatters, the list service over `readNotifications`.
- `shared/notifications/` (new): `NotificationDotService`, the service that holds `hasNew` for the bell. `ProviderShell` provides it, not root, so it dies with Sign out and never reads on the sign-in screens.
- The screen header: the bell gets the red dot and opens Notifications; the toast and `NOTIFICATIONS_COMING_SOON` go. The bell shows only on the four tab screens (Home, Jobs, Customers, More: Story 6.7, EXPERIENCE.md "Header"); a screen below a tab (the header already knows it for "‹ More", BUG-019) has none, so My Items, Company profile, Tax & Time zone, Account, Estimates & Invoices and Archived customers lose the bell 4.14-T1 left on them.
- Home: the bell comes back (`setBell(false)` goes), as Story 6.7 names Home among the screens with the bell and mockups 1 and 3 show it; this reverses the "no bell" of the Home layouts (3.8).
- `PROVIDER_ROUTES`: the `notifications` route, no tab. The Estimates & Invoices page: the dots on its two tabs and the `seen` calls.
- The light blue See all look moves from Home's stylesheet into a shared style partial, used by Home and Notifications.
- The contract of 6.7-T1: `NotificationResponse.Total` is written as a plain JSON number (`JsonNumberHandling.Strict`), so `openapi.json` and the generated client type it `number`, not the `Total` dictionary that the number-or-string schema produced. No behaviour change on the server.
- `injectUrlSearch`: a search write that replaces the entry keeps its router state, so Estimates & Invoices opened from Notifications still knows it after a search.

## 2. Data flow
**The bell dot**
1. `NotificationDotService` (provided by `ProviderShell`) reads `GET /api/notifications/has-new` on every `NavigationEnd` to another screen (a change of `?q=`, `?tab=` or the fragment alone is not one), when the app becomes visible again (`visibilitychange`), and every 60 seconds while the app is visible; the timer stops while it is hidden. The reads go through one `switchMap`, so only the latest answer counts.
2. The header shows the bell, with the dot, only on the four tab screens. No number. The bell's accessible name is "Notifications" and "Notifications, new" with the dot. A failed read changes nothing and shows nothing; the next trigger reads again.

**The Notifications screen**
3. A tap on the bell opens `/notifications` as a new history entry, with the tab it was opened from in the navigation state (`home`, `jobs`, `customers`, `more`).
4. The page sets the header: "‹ <tab label>" ("‹ Home", "‹ Jobs"…, worded back through the history), the title "Notifications", no bell, and `setActiveTab(<tab>)` so the bottom menu keeps the tab it came from. Opened with no state (a reload, a typed URL): "‹ Home" to `/home` and Home highlighted.
5. The page sends `POST /api/notifications` once, from its constructor: never from a resolver, a guard or a timer. Until it answers: the loading state of `ScreenState`.
6. The answer:
   - cards, newest first as the server sends them, each plain text, not a link or a button: the sentence by type ("Linda Brown approved estimate E-0001 · $187.43", "… rejected estimate …", "… paid invoice …", "… rejected invoice …", the amount by `formatCurrency`); the Job title; for a rejection, the comment in quotes on one line, cut with "…" by CSS (the whole text stays in the DOM); the time in the Provider's time zone against `VISIT_NOW`: "Today, 9:14 AM", "Yesterday, 6:40 PM", then "11/21/2026, 9:14 AM"; "now" is read again at midnight (a timer of at most an hour, as Home), so a screen left open overnight moves its cards to "Yesterday";
   - none: the bell icon, "No new notifications." and "We'll tell you when a customer replies or pays.";
   - an error: `LoadError` ("Couldn't load.", "Check your signal and try again.", **Try again**); Try again sends the same `POST` once more.
7. A successful answer sets `hasNew` to `false` in `NotificationDotService` and cancels a `has-new` read still in flight, so an older answer can't bring the dot back. The server has already marked the rows read, so leaving the screen in any way leaves nothing to show next time.
8. **See all estimates & invoices**, in `StickyActionBar` above the bottom menu in every state, the list scrolling under it; inactive (grey, `aria-disabled`, no link) while the `POST` is on its way, so the screen is not left before the Provider has seen what it marks read. It opens `/more/estimates-and-invoices` with `replaceUrl`, so the Notifications entry is gone from the history.

**Estimates & Invoices**
9. Opened from Notifications (the router state `{ from: 'notifications' }`, kept by the page's own tab and search writes) it is the same screen as from More: the URL is under `/more`, so More is highlighted and the header is the shell's default for a screen below More ("‹ More", no bell), as mockups 6 and 7 show. The ‹ goes to `/more` (`alwaysUrl`), not back through the history, so there is no way back to Notifications.
10. The page reads `GET /api/estimates-and-invoices/news` once when it opens and shows a red dot on each tab that has news.
11. Each time a tab's list is read from the server and shows its rows (the tab it opens on, each switch, Try again), the page sends `POST /api/estimates-and-invoices/{tab}/seen` and clears that tab's dot at once, without waiting for the answer. A list still loading, failed or with no answer in time sends nothing and keeps the dot; the kept rows of a switch back within 60 seconds send nothing either, as an answer that came after they were read is not in them. The dot comes back only with a new change, read the next time the page opens.
12. A failed `news` read shows no dots; a failed `seen` is ignored. Neither shows an error. No dot on More, at the bottom or in the More menu.

## 3. Alternatives
### A. Where the bell's dot lives and when it is read
- **A1: Each tab screen reads `has-new` and gives it to the header.** Pros: close to the issue's words ("read on the tab screens"). Cons: the same code on every screen that shows the bell, and a screen that forgets shows a wrong dot; the dot is fresh only when a screen opens.
- **A2: A root service, read on navigation and on return to the app.** Pros: one place, the header only reads a signal; taking the phone out of the pocket shows a new answer at once. Cons: a Provider who keeps looking at one screen doesn't see the dot until something changes.
- **A3: A2 and a 60-second timer while the app is visible.** Pros: the dot appears even while the Provider keeps looking at Home ("I don't miss an answer or a payment"); the timer pattern exists (`CustomerVersionWatch`); `has-new` is a cheap `EXISTS` and safe to repeat. Cons: a request a minute per open app; tests need fake time.

### B. Keeping an old `has-new` answer from bringing the dot back
- **B1: `switchMap` over the reads; the `POST` answer sets `false` and cancels a read in flight.** Pros: only the latest read counts; plain RxJS. Cons: the cancel has to be wired from the Notifications page to the service.
- **B2: A version counter: an answer older than the last `POST` is dropped.** Pros: works without cancelling the request. Cons: more state to keep and test for the same result.

### C. The route and the highlighted tab of Notifications
- **C1: `/notifications`, no tab; the previous screen and its tab in the navigation state.** Pros: matches mockup 2 (Home highlighted when opened from Home) and "‹ <previous screen>" from each of the four tab screens; uses `setActiveTab`, as the Estimate opened from Estimates & Invoices does. Cons: a reload loses the state, so a fallback is needed.
- **C2: A Notifications route under each tab (`/home/notifications`, `/jobs/notifications`…).** Pros: the URL gives the tab, even after a reload. Cons: four routes for one screen.

### D. The pinned light blue button
- **D1: `StickyActionBar` with the See all look moved into a shared style partial.** Pros: the bar already pins above the bottom menu and publishes its height, so the list scrolls under it; Home and Notifications share one look. Cons: touches Home's stylesheet (no behaviour change).
- **D2: A new shared button component.** Pros: the look and the link in one place. Cons: a component for two uses; the bar is still needed for pinning.

## 4. Chosen approach and why
1. **The bell's dot: A3.** **Reason:** the Provider often leaves the app open on Home; only the timer makes the dot appear without leaving the screen, and the cost is one cheap safe `GET` a minute while visible (developer decision, 16 Dec 2026).
2. **The bell, with its dot, only on the four tab screens, Home included.** **Reason:** Story 6.7 and EXPERIENCE.md ("Header") put the bell on Home, Jobs, Customers and More only; mockups 1 and 3 show it on Home, and mockups 6 and 7 show none on Estimates & Invoices, a screen below More. The header already tells a screen below a tab from a tab screen, so one check replaces the bell 4.14-T1 left on the More screens.
3. **The old answer: B1.** **Reason:** the shortest way to make the `POST` the last word; `switchMap` is already the project's pattern.
4. **The route: C1, with "‹ Home" and Home highlighted when there is no state.** **Reason:** one route; the label is the tab's, not its header text ("Home", not "Tue, Nov 24", as mockup 2 shows).
5. **The pinned button: D1.** **Reason:** reuses the bar the other lists pin their actions in; only a style moves.
6. **Estimates & Invoices from Notifications: the screen as from More, "‹ More" and no bell.** **Reason:** the story says it is the same screen as from More and not a separate one; with decision 2 it matches mockups 6 and 7.
7. **One `POST` only, from the page constructor; Try again is the only repeat.** **Reason:** every call marks what it returns read (6.7-T1). Checked: the service worker has no `dataGroups`, so it never touches `/api/`; `authInterceptor` repeats a request only after a `401`, which the server answers before reading anything.
8. **Tab dots: `seen` when a tab shows the rows it read, the dot cleared at once, no errors shown.** **Reason:** the dots are a hint ("if there is time" in the story); a failure must not get in the way of the list.

## 5. Risks and impact
1. **A lost `POST` answer loses the cards (known, accepted in 6.7-T1):** the server marks the rows read even if the answer never arrives. The Provider still has the emails (6.6) and the documents' statuses.
2. **A second `POST` from the same opening:** anything that runs the page twice (a resolver, a guard, a re-created component) would empty the list. The test "one call only" guards it.
3. **The bell on Home (3.8 changed):** the Home header gets the bell again; the Home tests that expect no bell change, and the date title has less room at 360 px and 200% text.
4. **The "Coming soon" tests go:** `provider-shell.spec.ts` and `screen-header.spec.ts` lose the toast tests, replaced by the dot and the navigation.
5. **The timer and battery:** one `GET` a minute while the app is visible; none while it is hidden or closed.
6. **A tab dot missed in a few seconds' window (known, 6.7-T1 risk 10):** an answer between the list read and the `seen` can lose its dot; the bell still shows it.
7. **Data isolation:** every call goes through the signed-in Provider on the server; the client stores nothing between sessions.
8. **The bell goes from the screens below a tab (4.14-T1 changed):** My Items, Company profile, Tax & Time zone, Account, Estimates & Invoices and Archived customers lose it; their tests that expect the bell change, and the header's right side is empty there.
9. **Home's See all jobs:** its look moves to the shared partial; the Home tests and layouts must stay the same.

## 6. Technologies
- Angular – 22; TypeScript – 6; RxJS – 7; SCSS; NSwag – 14 (the client generated in 6.7-T1); Vitest.

## 7. Questions for the BA/QA intern
None. The open points were settled with the developer on 16 Dec 2026: the dot is refreshed on navigation, on return to the app and every 60 seconds; the bell is only on the four tab screens, Home included (Story 6.7, EXPERIENCE.md), so Estimates & Invoices has "‹ More" and no bell, as mockups 6 and 7 show.

## 8. Estimate
2 Hours.

- layouts (12 PNGs at 360 px, 200% text included) - 0.5;
- failing tests and stubs (bell, list, states, one call, See all, tab dots) - 0.5;
- build (dot service and header, Notifications page, Home bell, Estimates & Invoices dots, shared style) - 0.75;
- checks and fixes - 0.25.
