---
title: '4.7-T2 Customer estimate page from the link'
type: 'feature'
created: '2026-12-07'
status: 'done'
baseline_commit: 'cb1d8e7da79fb290ce7c9665e398d44ad8ec3b9b'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story7/design-note-customer-estimate-page.md'
  - '{project-root}/_bmad-output/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Customer who taps the Estimate link has no page: `/e/{token}` falls to the signed-in shell. The public read (4.7-T1, `PublicEstimatesClient`) exists, and the shared `EstimateSheet` is ready (4.6-T2, cherry-picked).

**Approach:** Build the client of design note 4.7-T2 (the note is the source) to the layouts in `layouts/customer-estimate/`: a public, lazy route `/e/:token` with no guard and no shell, the sheet with call links, the answer line or Reject and Approve (stubs), the "just updated" banner from a 60-second version check, and the expired, canceled and couldn't-load cards. **Tests first:** commit the failing Vitest tests, then the code.

## Boundaries & Constraints

**Always:** The sheet as 4.6-T2 leaves it, with one opt-in input `callablePhones` (off by default). The page never passes `approvedOn` to the sheet. The card's texts, sentence case. No `Authorization` header and no refresh or sign-in redirect on `/api/public/`. The version check runs only while the document shows and the tab is visible, one at a time. The robots `noindex` meta only while on the page. US date format through `formatDate`. Existing specs pass with no expectation changed (new `it`s are fine).

**Never:** Approve and Reject calls (4.8, 4.9); the Not approved line (4.8-T2); server, `openapi.json` or generated client changes; nginx changes; moving the sheet out of `features/estimates/`; `ScreenState` for this page; a support footer; a wide (640 px) layout.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Working link | 200, no answer | Sheet (phones as `tel:+1…`, "$45.00 × 2", no chip, no "Approved on"), bar with Reject and Approve | N/A |
| Approved | 200, `approvedOn` | "You approved this estimate on MM/DD/YYYY." above the sheet; no bar | N/A |
| Not approved | 200, `notApprovedOn` | Sheet, no bar, no line | N/A |
| Nothing taxable | `tax` null | No tax line | N/A |
| Expired, deleted, unknown | 404 | Only the card "This link has expired." | N/A |
| Canceled | 410 | Only the card "This estimate was canceled." | N/A |
| No signal | status 0, 429, 5xx | Card "Couldn't load.", "Check your signal and try again.", Try again | Try again reads again |
| Change while open | `/version` > shown version (60 s tick or tab back to visible) | Info banner "This estimate was just updated." / "Refresh the page to see the latest version." with Refresh; bar stays | N/A |
| Refresh | Tap Refresh | Reads again; new document, banner gone | Failure: banner and old document stay, Refresh usable again |
| Gone while open | `/version` 404 or 410 | Switches to that card | Other failure ignored, next tick retries |
| Hidden tab | `visibilityState` hidden | No checks until visible | N/A |

</frozen-after-approval>

## Code Map

- `src/client/src/app/app.routes.ts` -- add `{ path: 'e', loadChildren: CUSTOMER_ESTIMATE_ROUTES }` before the shell (no guard); `app.routes.spec.ts` for route tests.
- `src/client/src/app/features/estimates/estimate-sheet/estimate-sheet.{ts,html,scss}` -- add `callablePhones` input; company phones as `<a href="tel:+1{digits}">` with `app-icon name="phone"`, keep `.phone-part` spans (no break inside the number), 48 px target. Reuse `phoneParts`, `logoBroken` fallback.
- `src/client/src/app/features/estimates/estimate-line/` -- already shows "× quantity" on read-only rows (4.4-T2); no change.
- `src/client/src/app/features/estimates/estimate-page/estimate-page.ts` -- reference for mapping a response to `EstimateSheetCompany` / `Customer` / `Heading` / `EstimateStoredTotals`; do not change.
- `src/client/src/app/api/generated/api-client.ts` -- `PublicEstimatesClient.getPublicEstimate(token)`, `getPublicEstimateVersion(token)`, `PublicEstimateResponse`; errors are thrown as the parsed `ApiProblemDetails` (with `status`, `code`) or `SwaggerException`.
- `src/client/src/app/api/api-errors.ts` -- `isNotFound`; add `isGone` (410 / `estimate.canceled`) next to it.
- `src/client/src/app/api/error-messages.ts` -- `Estimate_link_expired` text → "This link has expired."
- `src/client/src/app/auth/auth.interceptor.ts` -- `needsAccessToken` false for paths under `/api/public/`; `auth.interceptor.spec.ts` patterns (`settle`, `session`).
- `src/client/src/app/app.config.ts` + `ngsw-config.json` -- worker `enabled` also requires the start path not under `/e/` (a small exported `isCustomerPath`); `navigationUrls` = Angular defaults plus `!/e/**`.
- Reuse: `Banner` (info, `actionLabel`, `busy`), `StickyActionBar`, `Skeleton`, `Icon`, `formatDate`, `errorToMessage`/`ERROR_MESSAGES`, `LOAD_ERROR_TITLE`/`LOAD_ERROR_TEXT`, `Meta` from `@angular/platform-browser`, button mixins in `styles/_fields.scss`, `estimates.testing.ts` data style.

## Tasks & Acceptance

**Execution:**
- [x] `src/client/src/app/features/estimates/customer-estimate-page/customer-estimate-page.spec.ts`, `customer-estimate.service.spec.ts`, additions to `app.routes.spec.ts`, `auth.interceptor.spec.ts`, `estimate-sheet.spec.ts`, `error-messages.spec.ts` and a worker-config spec -- the failing tests of the matrix and of note section 4 item 11, with a stubbed client and fake timers; minimal stubs so they compile -- commit "Add failing tests for the customer estimate page (4.7-T2)".
- [x] `features/estimates/customer-estimate.service.ts` -- `get(token)`, `version(token)` over `PublicEstimatesClient`.
- [x] `features/estimates/customer-estimate.routes.ts` + `app.routes.ts` -- the lazy public route, title "Estimate".
- [x] `features/estimates/customer-estimate-page/` -- `state` signal (`loading`, `document`, `expired`, `canceled`, `error`), the sheet, answer line, banner, bar, end-state card, version check, meta; styles to the layouts.
- [x] `estimate-sheet` -- `callablePhones`.
- [x] `auth.interceptor.ts`, `app.config.ts`, `ngsw-config.json`, `api-errors.ts`, `error-messages.ts` -- as the Code Map.
- [x] `.claude/rules/client.md` -- the new files in Project Structure.

**Acceptance Criteria:**
- Given no session, when `/e/abc` opens, then no guard runs, no header or tab bar shows, and the request has no `Authorization` header (also with an old session in storage).
- Given the page is left, when the timer would fire, then no request is sent and the robots meta is gone.
- Given the Provider's Estimate screen and form, when their specs run, then they pass unchanged.

## Implementation Notes

- Failing tests committed first as `d2a088c1`; the build is uncommitted on top of it.
- **Refresh on 404 or 410** shows the expired or canceled card, as a version check does (the matrix's "Gone while open"); any other Refresh failure keeps the banner and the Estimate. Pinned by tests after the review.
- **Refresh race:** a Refresh read that comes back after a version check ended the page leaves the card in place.
- **Focus:** "Couldn't load." always takes the focus (as `LoadError`); the expired and canceled cards take it when the focus was on the page or fell to `<body>`; after a successful Refresh the focus goes to the page host.
- **Icons:** `check`, `timer` and `ban` added to the shared `Icon`.
- **Build warning:** `estimate-sheet.scss` is 226 bytes over its 5 kB style budget (a warning; two other components were already over).
- **Deferred:** a test that pins the service worker's `enabled` wiring (`deferred-work.md`); closed by the `bmad-review` fixes below.
- **`bmad-review` fixes (2026-12-07, chosen by the developer):** a 15-second time limit on every read (`CUSTOMER_REQUEST_TIMEOUT_MS`); the robots meta that was there before is put back on leave; the manifest link and the iOS app title leave `<head>` while the page shows; the tab title "Estimate E-0001 from {business}"; a hidden "Loading the estimate…" status; focus tests for Try again; `serviceWorkerEnabled(devMode, pathname)` tested; `navigationRequestStrategy: "freshness"` so a page comes from the network first; a failed Refresh never replaces a card a check showed; the banner stays while a check saw a newer version than the one Refresh brought; `publicErrorBodyInterceptor` keeps the status of a non-JSON 404 or 410 on `/api/public/`. The 60-second check also stops while the banner is up and after 60 minutes with no tap, key, wheel or return to the tab (`IDLE_STOP_MS`); the next of them checks at once and starts it again. Two tests changed because of them: the title expectation (route and page specs) and "asks one at a time" (now inside the 15-second limit).

## Spec Change Log

## Review Triage Log

| Source | Finding | Verdict | Evidence / route |
|---|---|---|---|
| verification-gap | Refresh answering 404/410 switches to the card but no test covers it, and the note says a failed Refresh keeps the banner | medium | Confirmed at `customer-estimate-page.ts` refresh catch; only `bare(0)` is sent in the Refresh tests. Ending on 404/410 matches the "Gone while open" row (the Estimate is gone); the "keep the banner" row reads as a failed read. Route: patch (test + Implementation Note). |
| verification-gap | Focus after a 404/410 check, after a successful Refresh and after Try again is untested | low | Only the first-load error focus is tested. The fix is a direct test addition. Route: patch (two tests). |
| verification-gap | The `enabled` wiring of the service worker is not tested, only `isCustomerPath` | low | True; pinning it needs `enabled` moved into a pure function. Route: defer. |
| blind + edge | A Refresh read in flight while a version check ends the page on 404/410 puts the old Estimate back with live buttons | medium | Confirmed: `checkVersion` guards only `checking`, and `refresh()` calls `show()` without checking the state. Route: patch (state guard + test). |
| blind | A failed Refresh gives no feedback | false | The frozen matrix sets this: "banner and old document stay, Refresh usable again"; the busy spinner ends. Rejected. |
| blind + edge | Token read once from the snapshot; `/e/a` to `/e/b` reuses the component | low | Nothing in the app links one token to another; a new link opens a new page load. Fix adds a param stream. Rejected. |
| blind | Approve and Reject do nothing | false | The intent makes them stubs until 4.8 and 4.9. Rejected. |
| blind | Expired card has no next step; the shared message changed | false | The intent and layouts set the only text "This link has expired."; only this page gets the code. Rejected. |
| blind | No `X-Robots-Tag` on the page HTML, only the JS meta | low | The intent excludes nginx changes; the API answers carry it. Rejected as out of scope by intent. |
| blind | No h1 in the document state; card h1 focused inside a live region; approved line role on first render | low | Card follows the existing `LoadError` pattern (role alert + focus); the sheet heading levels are 4.6-T2's. Fix is structural. Rejected. |
| blind | Response-to-sheet mapping copied from `estimate-page.ts` | low | Different response types; a shape change in the sheet inputs fails compile in both. A shared helper touches 4.6-T2 code. Rejected. |
| blind + edge | `isCustomerPath` misses `/e` and `/E/…` | false | The router is case-sensitive and `/e` has no matching child, so neither opens the Customer page; the worker registering there is the normal app. Rejected. |
| blind + edge | `telLinkOf` assumes 10 digits | false | The API documents company phones as 10 digits each (`EstimateCompanyResponse.phones`), validated at save. Rejected. |
| blind | Spec Implementation Notes and logs are empty | false | Fix is to edit this build's spec. Rejected. |
| blind | `Icon` import out of place in `estimate-sheet.ts` | low | True, cosmetic; direct correction. Route: patch. |
| edge | A stalled version request leaves `checking` true for good | low | Browsers fail stalled XHRs; a timeout operator adds a branch for a rare case. Rejected. |
| edge | A stalled first read leaves the skeleton up | low | Same as above. Rejected. |
| edge | 200 with an empty body makes `view()` throw; empty `/version` body | false | The server never answers 200 with no body on these routes (4.7-T1 controller). Rejected. |
| edge | `/e` or `/e/` with no token falls through to sign-in | low | A cut link nearly always keeps part of the token (404, expired card). Fix adds a route. Rejected. |

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: format, lint, all tests and build pass.
- `cd src/client && npm audit --audit-level=high` -- expected: no new findings from this task.

**Manual checks (if no CLI):**
- In a private window at 360 px and at 200% text, against the local stack: the page matches `layouts/customer-estimate/`; 404, 410 and no-signal cards; editing the Estimate as the Provider shows the banner within 60 s.
