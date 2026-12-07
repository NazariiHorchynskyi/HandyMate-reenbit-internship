# Design Note: 4.7-T2. Customer's Estimate page from the link
**Task:** [4.7-T2 Customer's Estimate page from the link](https://github.com/Reenbit/camp-2026-mmartsinko/issues/411) (Story 4.7: "Customer opens the Estimate link")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-07

## 1. What this touches
The Customer's page `/e/{token}` in the client, built to the layouts in `layouts/customer-estimate/`: the page, no tax, "just updated", approved, expired, canceled, couldn't load and 200% text. **Tests first:** the failing Vitest tests are committed before the code. The server side is done (4.7-T1: `PublicEstimatesClient`, `estimate.link_expired`, `estimate.canceled` are in the generated client).

- **Route:** `/e/:token` in `app.routes.ts`, with no guard and outside the provider shell, lazy-loaded through its own routes file.
- **The page:** `features/estimates/customer-estimate-page/`: reads the Estimate by token, draws it with the shared `EstimateSheet`, the answer line or the sticky bar with **Reject** and **Approve** (stubs until 4.8 and 4.9), the "just updated" banner, and the three end states.
- **Service:** `customer-estimate.service.ts` (the document and the version through `PublicEstimatesClient`).
- **Shared Estimate parts:** built on the sheet as 4.6-T2 leaves it (no status chip in the sheet, "$65.00 × 1" rows); `EstimateSheet` gets one opt-in input `callablePhones` (decision B); the Provider's screens don't change.
- **Session:** the auth interceptor leaves `/api/public/` untouched.
- **Service worker:** not registered when the app starts on `/e/`, and never serves `/e/*` from its cache.
- **Text:** `estimate.link_expired` reads "This link has expired." (the card); `estimate.canceled` stays "This estimate was canceled.".
- **nginx:** no change; `location /` already serves `index.html` for `/e/*`.

**Not in scope** (the card): Approve and Reject themselves (4.8, 4.9), the Not approved line (4.8-T2), the email to the Provider (4.10), the Invoice page (Epic 5).

## 2. Data flow
1. The Customer taps the link. The router matches `/e/:token` before the signed-in shell: no guard, no header, no tab bar. The page sets `<meta name="robots" content="noindex">` and shows the skeleton.
2. The service calls `GET /api/public/estimates/{token}` with no `Authorization` header (the interceptor lets `/api/public/` pass).
3. The answer decides what shows:
   - **200** → the sheet (company block with each phone as a `tel:` link and the logo or the initials, "Estimate E-0001", "Created MM/DD/YYYY", the Job title, the For card, the Line items with "unit price × quantity", the totals). `approvedOn` set → "You approved this estimate on MM/DD/YYYY." on top and no bar; `notApprovedOn` set → no bar (its line is 4.8-T2); neither → the bar with **Reject** and **Approve**.
   - **404** → only "This link has expired." (unknown, deleted or expired: the server answers them alike).
   - **410** → only "This estimate was canceled.".
   - **No answer, 429 or 5xx** → "Couldn't load.", "Check your signal and try again." and **Try again**, which reads again.
4. While the document is shown and the tab is visible, the page asks `GET …/{token}/version` every 60 seconds and when the tab comes back into view; the timer stops while the tab is hidden.
   - A higher `version` → the "This estimate was just updated." banner on top, with **Refresh**. The bar stays.
   - 404 or 410 → the page switches to that end state.
   - A failed check → nothing changes; the next check tries again.
5. **Refresh** → the document is read again; on success the new version shows and the banner goes; on failure the banner and the old document stay and **Refresh** can be tapped again.
6. Leaving the page stops the timer and the listener and removes the meta tag.

## 3. Alternatives

### A. Where the page lives

#### Option A: In `features/estimates/`, with its own routes file for `/e/:token`
- **Pros:**
  - Uses `EstimateSheet`, `EstimateLine`, `EstimateTotals` and the money helpers where they are; no import between features.
  - No file moves while 4.6-T2 changes the same parts in parallel.
- **Cons:**
  - The Provider's Estimate feature also holds a public page.

#### Option B: A new feature `features/customer-estimate/`, with the sheet and its parts moved to `shared/estimates/`
- **Pros:**
  - The public page is its own feature.
- **Cons:**
  - Moves about ten files and their specs; conflicts with 4.6-T2 and 4.8-T2, which change the sheet.
  - `shared/` would hold Estimate display code with business rules (totals).

### B. How the page uses the shared sheet
4.6-T2 (open PRs #433–#436, `feature/4.6-estimate-screen-and-the-link`) changes `EstimateSheet` for this page: the status chip leaves the sheet (`EstimateSheetHeading.status` goes; the Provider's screen draws the chip above it), the read-only rows show "$65.00 × 1" (4.4-T2, merged into it by #433), and the sheet passes an optional `approvedOn` to the totals ("Approved on" under Total). Left for the Customer: the company phones as call links.

#### Option A: The 4.6-T2 sheet as it is, plus one opt-in input `callablePhones`
- **Pros:**
  - The Customer sees exactly the Provider's sheet (4.6-T2's build, decision 1: "4.7 uses it as it is"); no status, quantity or frame switch is needed.
  - One small input, off by default: the Provider's screens and their specs don't change.
- **Cons:**
  - The layouts of this task follow the sheet (redrawn on 2026-12-07): the white card with its border on the grey page, and "Created" above the Job title, instead of the card's and mockup 1's order.
  - Waits for 4.6-T2 to be merged.

#### Option B: One opt-in input `forCustomer` for the call links, no frame and the card's order (Job title above "Created")
- **Pros:**
  - The layouts as drawn.
- **Cons:**
  - Two orders and two frames of one sheet; every later change of the sheet (4.8-T2, Epic 5's Invoice) has to keep both.

#### Option C: Build on the sheet before 4.6-T2, with `forCustomer` hiding the chip and adding "× quantity"
- **Cons:**
  - Repeats what 4.4-T2 and 4.6-T2 already do; a merge conflict in the sheet and the row when they land.

### C. How the page notices a change

#### Option A: Ask `/version` every 60 seconds while visible and on `visibilitychange`
- **Pros:**
  - A few bytes per check; the route 4.7-T1 made for it.
  - No checks while the phone is in a pocket.
- **Cons:**
  - Up to 60 seconds late; uses 1 of the 60 requests a minute per IP.

#### Option B: Read the whole document on the same schedule
- **Cons:**
  - Many times the data, and a new logo link each time; the page would also have to compare documents.

### D. The access token on public calls

#### Option A: The interceptor lets `/api/public/` pass untouched
- **Pros:**
  - A Provider who opens their own link on a phone with an old session is never refreshed or sent to sign in.
  - The token of a signed-in Provider never goes to a public route.
- **Cons:**
  - One more path rule in the interceptor.

#### Option B: Leave the interceptor as it is
- **Cons:**
  - With an expired refresh token in storage, the interceptor clears the session and opens sign-in instead of the Estimate.

### E. The service worker on the Customer's phone

#### Option A: Don't register it when the app starts on `/e/`, and leave `/e/**` out of its `navigationUrls`
- **Pros:**
  - The Customer's phone doesn't download and keep every app file over 4G for one page.
  - On a Provider's device where it already runs, `/e/*` always comes from the network.
- **Cons:**
  - A Customer who later signs up as a Provider gets the worker on their first signed-in visit, not before; harmless.

#### Option B: Only leave `/e/**` out of `navigationUrls`
- **Cons:**
  - Every Customer installs the worker and prefetches the whole app (`installMode: prefetch` on `/*.js`).

## 4. Chosen approach and why
1. **Where: A, Option A.** `features/estimates/customer-estimate.routes.ts` (`CUSTOMER_ESTIMATE_ROUTES`, title "Estimate") with `customer-estimate-page/` and `customer-estimate.service.ts`; `app.routes.ts` gets `{ path: 'e', loadChildren: … }` before the shell.  
   **Reason:** the sheet's own comment already plans for the Customer's page in this feature; nothing moves while 4.6-T2 is open.
2. **The sheet: B, Option A.** The page uses `EstimateSheet` as 4.6-T2 leaves it: the white card on the grey page, no status chip, "$45.00 × 2" rows, "Created" above the Job title. One opt-in input `callablePhones` draws each company phone as `<a href="tel:+1…">` with the phone icon and a 48 px target; off by default. The page doesn't pass `approvedOn`: the answer line on top says it (mockup 3 has no "Approved on" under Total). The layouts in `layouts/customer-estimate/` were redrawn to match on 2026-12-07 (from 4.6-T2's `estimate_pending_no_link`): the card frame on the grey page, "Created" above the Job title, and at 200% text the rows stacked with the badge on top, as 4.6-T2's `estimate_large_text`.  
   **Reason:** 4.6-T2 made the sheet for this page; one input is the only difference, and the Customer and the Provider see the same document. **Order:** the tests can be written now; the build starts once #433–#436 are merged into `feature/4.6-estimate-screen-and-the-link` and that is merged into this branch.
3. **Version check: C, Option A.** `setInterval` of `VERSION_CHECK_INTERVAL_MS` (60,000) started while the document shows and the page is visible, cleared on `visibilitychange` to hidden and on destroy; a check on return to visible; one check at a time.  
   **Reason:** the card's proposal (Open 2) and the cheapest route.
4. **Interceptor: D, Option A.** `needsAccessToken` returns false for paths under `/api/public/`.  
   **Reason:** a public page must never depend on a session.
5. **Service worker: E, Option A.** `provideServiceWorker` gets `enabled: !isDevMode() && !isCustomerPath(location.pathname)`; `ngsw-config.json` gets `navigationUrls` with the defaults plus `!/e/**`. The API is on its own host and there are no data groups, so `/api/public/*` is never cached.  
   **Reason:** the card ("doesn't serve /e/* … from its cache") and the Customer's data plan.
6. **Page states.** `ScreenState` is not used: its error look sits on the page, and the layouts put all three end states in one centred card. The page has its own `state` signal (`loading`, `document`, `expired`, `canceled`, `error`); the end-state card is a small presentational part of the page. Loading shows the shared `skeleton`. **Try again** is a button with the focus moved to the card's title on error, as `LoadError`.
7. **The banner and the answer line.** "Just updated" is `app-banner` (info) with **Refresh** as its action and `busy` while reading; announced as `status`. The approved line is a green block (success tint, check icon), announced on load; the date comes from `formatDate`.
8. **The bar.** `app-sticky-action-bar` with **Reject** (secondary) and **Approve** (primary), side by side, stacked at large text as the form footer. Both emit to stubs that do nothing until 4.8 and 4.9.
9. **noindex.** The page adds the robots meta through Angular's `Meta` on init and removes it on destroy, so no other page carries it. `index.html` already sends `no-referrer`.
10. **Texts.** The card's words, sentence case. "This link has expired." replaces "This estimate link has expired. Ask for a new one." in `ERROR_MESSAGES` (only this page gets the code); the page shows the end-state text through `errorToMessage`.
11. **Tests (written first, failing).** With a stubbed `PublicEstimatesClient` and fake timers:
    - **No sign-in:** `/e/abc` matches without `authGuard` and with no shell (no header, no tab bar); the request has no `Authorization` header even with a session in storage.
    - **The page:** the parts in order; each company phone is a `tel:` link; the logo, or the initials when there is none or it fails; "× quantity" and no status chip (from the shared sheet); no "Approved on" under Total; no tax line with nothing taxable.
    - **Buttons:** no answer → **Reject** and **Approve**; `approvedOn` → "You approved this estimate on 12/02/2026." and no buttons; `notApprovedOn` → no buttons.
    - **Change while open:** a higher version after 60 seconds, or on return to the tab → the banner; the same version → none; hidden tab → no checks; **Refresh** reads again and the banner goes; a failed Refresh keeps the banner.
    - **Not found:** 404 → only "This link has expired."; 410 → only "This estimate was canceled."; the same while open, from a version check.
    - **No signal:** "Couldn't load.", the grey line and **Try again**, which reads again; 429 the same.
    - **No caching and no indexing:** the robots meta while on the page and gone after; `ngsw-config.json` leaves out `/e/**`; the worker is off on `/e/`.
    - **Provider screens unchanged:** the existing sheet, line and page specs pass with no expectation changed.

## 5. Risks and impact
1. **4.6-T2 is not merged yet:** this page needs its sheet (no chip, "× quantity", `approvedOn`). If #433–#436 change during review, the page follows; if they are late, the build waits. `callablePhones` is the only change to the sheet, so the merge is small.
2. **Existing functionality:** `callablePhones` is off by default and the interceptor change affects only `/api/public/`; the Provider's screens and their specs must stay green with no expectation changed.
3. **Service worker on a Provider's device:** a worker installed before this change still serves `/e/*` from its `index.html` until it updates to the new `ngsw.json`. The page then still reads live data (no data groups), so the Customer sees the right Estimate.
4. **Rate limit:** the checks use 1 request a minute per IP of the 60 allowed; Customers behind one shared IP (an office) could reach 429. The page then shows "Couldn't load." with **Try again**; a check that gets 429 is ignored.
5. **Banner out of view:** a Customer scrolled down to the buttons may not see "just updated". It is announced (`status`), and approving an old version is refused by 4.8 (409), which shows the banner again.
6. **Logo link lasts 15 minutes:** a page left open longer shows the initials after the link fails (the sheet already falls back); **Refresh** or a reload gets a new link.
7. **Not approved:** no line until 4.8-T2; until then nothing can set `notApprovedOn`, so no Customer sees a page without buttons and without an explanation.
8. **Security:** the token is only in the URL; the page logs nothing; the comment of 4.9 will be shown as text, never HTML. Link previews in messaging apps get `index.html` with no Estimate data.
9. **Total below the fold:** with two phones and three items the Total is under a 360 × 800 screen (its row ends about 240 px below the bar's top edge); **Approve** is always visible in the bar.

## 6. Technologies
- Angular – 22.2.4 (router, `Meta`, signals), @angular/service-worker – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- NSwag-generated `PublicEstimatesClient` of 4.7-T1.
- Vitest – 5.0.5, jsdom – 30.1.3 (fake timers, `document.visibilityState`).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** how often the page checks for a change (Open 2 of the card): every 60 seconds while the tab is visible and when it comes back into view (proposed)?
- **Acceptance criteria:** **Refresh** as the banner's own button, lighter than the filled button of mockup 2, so **Approve** stays the only filled blue button (as drawn in the layouts)?
- **Acceptance criteria:** the Total is below the fold on a 360 × 800 phone with two phones and three items, while **Approve** stays visible in the bar. Acceptable, or should the page be tighter?

## 8. Estimate
3 Hours.

Compared with the 4.3-T2 tests and build (1.5 h estimated for the build, about 1 h actual): one new page with a timer, plus small changes in four shared places.

- failing tests – 1 h;
- route, service, page states, the sheet input – 1 h;
- version check, banner, interceptor, service worker, meta – 30 min;
- checks, reviews, fixes, manual check in a private window – 30 min.
