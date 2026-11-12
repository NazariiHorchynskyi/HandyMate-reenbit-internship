# Design Note: 1.6-T2. Add More → Account with the Sign out button
**Task:** [1.6-T2 Add More → Account with the Sign out button](https://github.com/Reenbit/camp-2026-mmartsinko/issues/31) (Story 1.6: "App shell: navigation, header and More menu")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-11-11

## 1. What this touches
Client only. No server, API, `openapi.json` or database changes: `AuthService.signOut()`, `POST /api/auth/sign-out`, the `storage` listener and the guard all exist since 1.3-T6 and are reused as they are.

Today the More screen (P-17) has no rows ("Nothing here yet."), its own `<h1>` "More", and the temporary **Sign out** button that 1.3-T6 put there until P-26 Account exists. There is no header yet. This task:
- adds the **screen header** of Story 1.6 to the signed-in shell (mockups `layouts/more_options_360.png` and `layouts/account_360.png`): the screen title on the left and ← Back on screens below a tab;
- adds the "Settings" group with one **Account** row to `MORE_SECTIONS`, and restyles the More rows as in `layouts/more_options_360.png`: the group heading "Settings" above a white card (DESIGN.md `card`: `surface-base`, 1 px `border-default`, `rounded.lg`) on the grey page background; inside it the rows (`list-row`: label on the left, chevron on the right, `row-min-height`, `spacing.3` / `margin-mobile` padding) with a divider between rows and none after the last;
- adds the P-26 Account screen at `/more/account` with the **Sign out** button, styled as in `layouts/account_360.png`: white, 2 px red border, red text, full width;
- moves the Sign out button and its "busy" state from `MorePage` to the new `AccountPage`, so More no longer has it.

Files (`src/client/src/`):
- `app/layout/provider-shell/screen-header/` (new): `<app-screen-header>`: title and Back; its tests.
- `app/layout/provider-shell/provider-shell.ts`, `.scss`, `.spec.ts`: renders the header at the top of `<main>`, above the banners.
- `app/features/more/more-page/more-page.ts`, `.html`, `.scss`, `.spec.ts`: the Account row; the card look of the rows; the page's own `<h1>` (now in the header), the button, `signingOut`, `AuthService` and `Spinner` removed.
- `app/features/jobs/jobs-page/jobs-page.html`, `.ts`, `.scss`, `.spec.ts` (Jobs tab from 1.5-T2): the page's own `<h1>` "Jobs" removed (now in the header); the page starts close to the header, as More.
- `styles/_tab-page.scss` (from 1.5-T2): `tab-page-title` is now used by the header's `<h1>`.
- `app/features/more/more.routes.ts`: child route `account` (lazy, `title: 'Account'`).
- `app/features/account/account.routes.ts`, `app/features/account/account-page/` (new): the Account screen and its tests.
- `app/shared/ui/icon/icon.ts`: a `chevron-left` icon for Back.
- `styles/_fields.scss`: a `button-danger` mixin (DESIGN.md `button-danger` token: white, 2 px `danger` border, `danger` text, `control-height`, `rounded.md`).

Not in scope: the content of the Account mockup other than Sign out (Email and Change password come with Story 1.9), the Notifications bell in the header with "Coming soon" (Story 1.6, not this task) and its unread count (Epic 4), the Company profile (1.7) and Tax and time zone (1.8) rows shown in the More mockup (each story adds its own row to the same card), icons in the More rows (DESIGN.md mentions them, the mockup has none), changing the sign-in email (out of the MVP).

## 2. Data flow
**Header** (on every signed-in screen):
1. After each navigation the header takes the deepest active route. Its resolved `title` (the same one Angular already puts in the browser tab) becomes the header's `<h1>`: "Jobs" on `/jobs`, "More" on `/more`, "Account" on `/more/account`. Pages no longer render their own `<h1>`.
2. If that route is below a tab (its path inside the tab is not empty, e.g. `account` under `more`), the header shows a ← Back button (accessible name "Back"). Tapping it navigates one level up, to the current URL without the segments of the last route that has any: Account (`/more/account`) → More (`/more`).


**Account and Sign out:**
1. The Provider taps the **More** tab. The header says "More"; the page shows the heading "Settings" and one row, **Account**, a link to `/more/account`.
2. Tapping the row navigates to `/more/account`. `authGuard` on the shell route runs as for every signed-in screen; the Account page is loaded lazily; the browser tab title and the header say "Account"; the header shows ← Back; the More tab stays active (`routerLinkActive` is not exact). The page shows the **Sign out** button.
3. The Provider taps **Sign out**. The page sets `signingOut` to `true`: the button is disabled, shows the spinner and `aria-busy="true"`, so a second tap does nothing. It calls `AuthService.signOut()` once.
4. `AuthService.signOut()` (unchanged, 1.3-T6): waits for a refresh in progress, takes the refresh lock, sends the refresh token to `POST /api/auth/sign-out` and waits at most 5 seconds, then forgets both tokens on this device only and navigates to `/sign-in` with `replaceUrl: true`. No `reason` query parameter, so P-01 shows no "session expired" message.
5. The shell (with the header) and the Account page are destroyed. Removing the refresh token from `localStorage` fires the `storage` event in other tabs, and each of them opens `/sign-in` by itself.
6. Back after sign-out: the history is `/more`, `/sign-in` (the Account entry was replaced). Back goes to `/more`, the guard finds no refresh token and returns P-01. The Account screen and the More screen are never shown again.
7. Opening `/more/account` without a session (a saved link, a signed-out tab): the guard sends the Provider to `/sign-in?returnUrl=%2Fmore%2Faccount` with no message; after signing in they come back to Account.

## 3. Alternatives

### Decision 1: how "Back returns to More" works while the header does not exist yet

#### Option A: a "Back" link at the top of the Account page, `routerLink="/more"`
- **Pros:**
  - Small: one link, one icon.
- **Cons:**
  - Temporary code that the header task must remove.
  - Not what the mockup shows: Back sits in the header next to the title.

#### Option B: only the browser Back button
- **Pros:**
  - No code.
- **Cons:**
  - Nothing on the screen to tap; the browser Back button is hard to find in a home-screen web app and in some in-app browsers.

#### Option C: build the header with ← Back in this task
- **Pros:**
  - The final solution at once, as in both mockups; every later screen gets the title and Back for free.
  - No temporary code to remove later.
- **Cons:**
  - Bigger scope: the title, Back, and the layout at three widths.
  - Overlaps the header part of Story 1.6 if someone else has already started it.

### Decision 2: where the Account screen code lives

#### Option A: inside the More feature (`features/more/account-page/`)
- **Pros:**
  - Next to the route that opens it; no new routes file.
- **Cons:**
  - Story 1.9 adds a password form, a service and validators; More would grow into a folder of unrelated settings, and 1.7 and 1.8 would add theirs too.

#### Option B: its own feature folder (`features/account/`) with `account.routes.ts`, loaded by `more.routes.ts` under `account`
- **Pros:**
  - Same structure as the other features (`features/auth/sign-in/`…): one folder per screen with its routes; 1.9 adds its files there.
  - Its own lazy chunk; the More screen does not load the password code later.
- **Cons:**
  - One more small routes file.

### Decision 3: the look of the Sign out button

#### Option A: keep the text action (blue text, as on More today)
- **Pros:**
  - No new style.
- **Cons:**
  - It is the main action of the screen until 1.9, and a blue word is easy to miss for a Provider of about 60.

#### Option B: a secondary button (white, 2 px blue border)
- **Pros:**
  - Clearly a button, as DESIGN.md describes secondary buttons.
- **Cons:**
  - Not what the mockup shows.

#### Option C: a red outlined button, as in `layouts/account_360.png`
- **Pros:**
  - Matches the mockup; clearly a button, full width, 56 px tall, and clearly different from the blue "Change password" button that 1.9 puts above it.
  - The look already exists as the `button-danger` token in DESIGN.md, so no new colour is invented.
- **Cons:**
  - DESIGN.md says the danger button is used "inside confirm dialogs only"; this is a second use (section 7).

### Decision 4: where the header gets its title

#### Option A: the header reads the `title` of the deepest active route
- **Pros:**
  - One source: the route `title` already sets the browser tab title, so the two can never differ.
  - A new screen gets its header by adding `title` to its route; no page code.
- **Cons:**
  - A title that depends on data (e.g. a Customer's name, later) needs a title resolver on the route.

#### Option B: each page renders `<app-screen-header title="…">` itself
- **Pros:**
  - Easy to pass any title, also one from loaded data.
- **Cons:**
  - Every page must remember it; the title is written twice (route and page) and can drift.

### Decision 5: where ← Back goes

#### Option A: one level up (the current URL without the segments of the last route that has any)
- **Pros:**
  - Predictable: Account → More, also when Account was opened from a saved link or after sign-in with `returnUrl` (no previous in-app page).
  - Uses the route tree; no history tracking.
- **Cons:**
  - When a screen can be reached from two places later (e.g. a Customer card from a Job), Back goes to its parent, not to where the Provider came from.

#### Option B: browser history (`Location.back()`)
- **Pros:**
  - Returns to the exact previous screen.
- **Cons:**
  - Opened from a saved link, Back leaves the app; after sign-in with `returnUrl` it goes back to P-01 (the guest guard then redirects).

## 4. Chosen approach and why
1. **Decision 1: Option C, the header in this task.**  
   **Reason:** both mockups show Back in the header next to the title, and the header is needed by every later screen. Building it now avoids a temporary Back link that would have to be removed.

2. **Decision 2: Option B, `features/account/`.**  
   **Reason:** it follows the existing feature structure and leaves room for Story 1.9 (password change on the same screen) without growing the More feature. The URL stays `/more/account`, so the More tab stays active.

3. **Decision 3: Option C, the red outlined button from the mockup.**  
   **Reason:** it is what the mockup shows, it is easy to find for the target user, and it reuses the `button-danger` look from DESIGN.md.

4. **Decision 4: Option A, the route `title`.**  
   **Reason:** one source for the browser tab and the header, and no code in each page. Data-based titles can use Angular's title resolver when they appear.

5. **Decision 5: Option A, one level up.**  
   **Reason:** today the only screen below a tab is Account, and its parent is always More. Going up also behaves well after a saved link and after sign-in. The browser Back button still returns to the exact previous screen.

Sign-out behaviour stays exactly as agreed in 1.3-T6 (this device only, at most 5 seconds, P-01 with no message, other tabs follow, `replaceUrl`): the page only calls `AuthService.signOut()`.

## 5. Risks and impact
1. **The header is new on every signed-in screen:** More and Jobs lose their own `<h1>` (one `<h1>` per screen, now in the header), and the shell layout changes at 360, 600 and 1024 px (next to the rail on desktop). Existing More, Jobs, routes and shell tests that look for the page's `<h1>` are updated.
2. **Overlap with the rest of Story 1.6:** if the header is also planned as a separate task, the two must not be done twice. To be agreed with the team before starting.
3. **The two mockups draw the header differently:** on More it is the title on the page background; on Account a white bar with a bottom border, the chevron and the title. The note follows the look of each mockup (section 7). The bell drawn on the More mockup is left out of this task, so the header's right side stays empty until the bell is added.
4. **The danger button outside a dialog:** DESIGN.md limits `button-danger` to confirm dialogs. The mockup uses it for Sign out; DESIGN.md may need a note so the next screens do not copy it for other actions.
5. **The Sign out button leaves the More screen:** anyone who tests sign-out on More (row 1.3 of the test plan) must now go More → Account. The More tests for the button move to the Account page tests.
6. **Conflicts with 1.7 and 1.8:** both add rows to `MORE_SECTIONS` and routes to `more.routes.ts`. Small, one-line merge conflicts possible.
7. **The More rows change look:** from full-width rows with top and bottom lines to rows in a rounded card, as in the mockup. The whole row stays the link (one tap target, at least `row-min-height` tall), and the focus ring follows the card's rounded corners on the first and last row. The task text said "the existing More row look"; the mockup replaces it.
8. **The More empty state stops showing:** with the Account row, "Nothing here yet." is never shown with the real data; it stays for the `sections` input and its test.
9. **Focus after navigation:** Angular does not move focus on a route change; a keyboard user starts again from the top. In the DOM the order is nav, header (Back, title), then the page. Checked by hand; not changed here.
10. **Slow sign-out:** the button stays disabled with the spinner for up to 5 seconds on a bad connection; after that the Provider is signed out anyway (1.3-T6, decision 4).
11. **Security:** no change. The page is behind the existing `authGuard`; Back after sign-out is covered by the guard (no refresh token → P-01) and `replaceUrl`.


## 6. Technologies
Nothing new is added.
- Angular – 22.2.4 (standalone components, signals, OnPush, lazy routes, `Router` events and route `title`, `routerLink`, `routerLinkActive`).
- TypeScript – 6.0.3.
- RxJS – 7.8.2 (router events in the header; the existing `AuthService`).
- SCSS – existing tokens and mixins, plus the new `button-danger` mixin.
- Vitest – 5.0.5, jsdom – 30.1.3, Angular `RouterTestingHarness` and `HttpTestingController`.

## 7. Questions for the BA/QA intern
- **Requirements:** the header on More is the title on the page background; on Account it is a white bar with a bottom border. Is that difference intended (tab screens vs screens below a tab), or should all screens use one look?
- **Requirements:** DESIGN.md allows the red outlined (danger) button only inside confirm dialogs, but the Account mockup uses it for Sign out. Please confirm, and update DESIGN.md.

## 8. Estimate
**4 hours.**
- Header: title from the route, ← Back one level up, the `chevron-left` icon, its place in the shell at three widths: 1 h.
- More row in the card look, the `account` route and the Account page with the moved button and the `button-danger` mixin: 0.75 h.
- Vitest (header, More, Account, sign-out to P-01, guard redirect) and updating the shell and More tests: 1.25 h.
- Project checks and the manual check in Docker Compose at three widths, two tabs and keyboard only: 1 h.
