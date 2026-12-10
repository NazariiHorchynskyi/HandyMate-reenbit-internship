# Design Note: 4.1-T2. Build: Estimate form from the Job
**Task:** [4.1-T2 Estimate form from the Job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/345) (Story 4.1: "Estimate form from a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-01

## 1. What this touches
**Client only**, step 3 of 3 of the card (layouts, failing tests, then the build): the code that makes the 36 failing tests of `design-note-estimate-form-tests.md` pass and matches `layouts/estimate-form/` (`design-note-estimate-form-layouts.md`), on Andriy's endpoints of 4.1-T1 (`POST /api/jobs/{jobId}/estimates`, `GET /api/estimates/{id}`, `JobResponse.estimate`). Branch `task/estimate-form-build-#345` from `task/estimate-form-page-tests-#345`; `origin/feature/4.1-estimate-form-from-a-job` has nothing the branch lacks, so no merge.

**Andriy's changes win over the card** (`design-note-estimate-create-and-read-endpoints.md`, section 5a): `409 estimate.already_exists` opens the Estimate the Job now has, with no error; `job.locked` and `job.completed_locked` come on `jobId` and are form-level; `409 resource.changed_elsewhere` on create reads the Job again and offers a one-tap retry (item 7, with a new test here; developer decision: the existing amber banner with **Reload**).

**New:** `features/estimates/` built: `EstimateService`, `EstimateSheet` (the printed form), `EstimateFormPage`, `EstimatePage`, `ESTIMATES_ROUTES` with titles and `fullScreen`; `features/jobs/estimate-part/` built and placed on the Job screen.  
**Shared code changed, only what this screen needs:**
- `layout/provider-shell/provider-routes.ts`: `jobs/:jobId/estimates` (lazy `ESTIMATES_ROUTES`, no tab) before `jobs`;
- `layout/provider-shell/provider-shell.ts` and `.scss`: no tab bar and no rail on a route with `data.fullScreen`;
- `screen-header/`: `HeaderBack.run`, an optional action the worded back calls in place of going back;
- `shared/ui/form-footer/`: an optional `canSave` input (Save inactive when false; default `true`, so every form today is unchanged);
- `shared/history/overlay-history.ts`: `exit()`, which steps back over the page's Back entry and resolves when the router has handled it (section 4, decision 4);
- `shared/estimates/estimate-statuses.ts` (new): the four Estimate statuses with their word and chip family, as `shared/jobs/` does for Jobs, so the Job screen and the Estimate screens show a status the same way;
- `initialsOf` moves from `features/company-profile/logo-image.ts` to `shared/formatting/initials.ts` (the company block needs it; features don't import each other); `logo-image.ts` re-exports it, so its tests stay as they are;
- `features/jobs/job-page/`: the Estimate part after Visits.

**Not in this task:** the picker and the Line item editor (4.2; the rows here only show what is in `items`), tax and totals (4.3), Generate link (4.4), Edit, More → Estimates and Choose job, the nine `estimate.item_*` codes (decision 5), the server.

## 2. Data flow
1. The Job screen reads `GET /api/jobs/{id}`; after Visits the Estimate part shows "No estimate yet." with **Add estimate** (Active Job only), or the row of `estimate` (number, "Created MM/DD/YYYY", Subtotal, status chip, ›).
2. **Add estimate** opens `/jobs/{jobId}/estimates/new` as a new history entry. The route has `data.fullScreen`, so the shell hides the tab bar; the header shows "‹ Job" and "New estimate", no bell.
3. The form reads the Job (`EstimateService.job`) and the Company profile (`EstimateService.profile` with the Provider id of `CurrentUserService`) and gives the Estimate sheet what it shows: the company block (logo from the fresh `logoUrl`, or the initials), "Number and date after Save", the Job title, the For card (Customer's name, the Job's address, the Customer's phone), the Line items (two grey rows when empty), Add item, Subtotal, Tax $0.00, Total.
4. Line items come into the sheet's `items` (until 4.2 only from the tests). With at least one, Save is active and closing asks "Discard changes?".
5. Save sends `POST /api/jobs/{jobId}/estimates` once; the `201` answer opens `/jobs/{jobId}/estimates/{id}` in place of the form, so Back from it goes to the Job. That screen reads `GET /api/estimates/{id}` and shows the same sheet read-only, with the number, the status chip and "Created MM/DD/YYYY", and the tab bar with Jobs active.
6. Failures: no signal or anything unexpected → "Couldn't save…" with Try again, items kept; `job.locked` / `job.completed_locked` → back to the Job, which reads itself again; `estimate.already_exists` → the Job read again, its Estimate opened; `resource.changed_elsewhere` → the amber banner "This was changed on another device. Reload to see the latest." with **Reload**, which reads the Job again: its Estimate opens if it has one now, else the banner closes and the items stay, so Save can be tapped again.

## 3. Alternatives

### A. How the form becomes a full screen with no tab bar
#### Option A1: route `data.fullScreen`, read by the shell on each `NavigationEnd` (the deepest route's data)
- **Pros:**
  - The form keeps everything the shell gives: the header, banners, toasts, `CurrentUserService` (provided by the shell), `AppHistoryService`.
  - The tests already fix `data.fullScreen`; any later full-screen form only sets the flag.
- **Cons:**
  - The shell learns one more route flag.
#### Option A2: the form as a top-level route outside the shell, with its own layout
- **Cons:**
  - No `CurrentUserService`, header or toast there; a second layout to keep.

### B. How "‹ Job" goes through the form's close check
#### Option B1: `HeaderBack.run`: when given, the worded back calls it in place of going back
- **Pros:**
  - Cancel, "‹ Job" and Back all reach one `requestClose()`; a few lines in the 3.8-T2 header, whose tests are unchanged.
- **Cons:**
  - The header can now run screen code, as `HeaderAction` and `HeaderMenu` already do.
#### Option B2: `canDeactivate` on the form route
- **Cons:**
  - Also runs on Back, where a refused navigation breaks the history (the app has no `canceledNavigationResolution: 'computed'`); the tests note chose `OverlayHistory` for Back.

### C. The shape of the shared Estimate sheet
#### Option C1: the sheet takes a neutral view (company block, title, For lines, the saved heading or none, `items`, `editable`); the form makes it from the Job and the profile, the Estimate screen from `EstimateResponse`
- **Pros:**
  - One sheet for the form, the Estimate screen and later the Customer's page (4.5), whose data comes in two shapes (the Job before Save, the copied Customer block after it).
  - The Job stays an input of the form page: Choose job later only changes where the Job comes from; a `titleEnd` content slot beside the Job title leaves room for its button.
- **Cons:**
  - Two small mappings, one per page.
#### Option C2: the sheet takes `JobResponse` and `EstimateResponse` itself
- **Cons:**
  - The sheet knows two API shapes and which wins; the Customer's page would bring a third.

### D. `409 resource.changed_elsewhere` on create (not in the card)
#### Option D1: the amber banner Story 4.1 already has for this case, "This was changed on another device. Reload to see the latest.", with **Reload**: it reads the Job again; if it has an Estimate now, that opens (as `already_exists`); else the banner closes and everything stays, so Save can be tapped again
- **Pros:**
  - Andriy's item 7 (read again, then one tap to save); the same text and button as every other conflict in the app, no new text; the Provider loses nothing and is not told to check a signal that is fine.
- **Cons:**
  - Two taps to save again (Reload, then Save) instead of one.
#### Option D2: the same "Couldn't save. Check your signal…" banner as no signal
- **Cons:**
  - Blames the signal for something that is not.

## 4. Chosen approach and why
1. **Routes and shell: A1.** `PROVIDER_ROUTES` gets `{ path: 'jobs/:jobId/estimates', loadChildren: ESTIMATES_ROUTES }` before `jobs`, with no `data.tab` (it is not a tab; the Jobs link stays active on `/jobs/…` by `routerLinkActive`). `ESTIMATES_ROUTES`: `new` with title "New estimate" and `data: { fullScreen: true }`; `:id` with title "Estimate". The shell computes `fullScreen` from the deepest route on each `NavigationEnd` and leaves out `<app-main-nav>` (bar and rail), and the sticky-bar offset drops to 0, so Cancel and Save sit at the very bottom. **The existing test that changes:** `provider-routes.spec.ts`, "leaves the Add job button out of the tabs and out of the screens of the router": the screens are now `['home', 'jobs/:jobId/estimates', 'jobs', 'customers', 'more']`; the rest of it (no Add job tab, every screen has a path) stays. **Reason:** the shell keeps what the form needs; the route order makes the more specific path win.
2. **Header: B1.** `HeaderBack` gets `run?: () => void`; `backTo` calls it when set and does nothing else. The form sets `{ label: 'Job', url: '/jobs/{jobId}', run: () => requestClose() }`; the Estimate screen sets `{ label: 'Job', url: '/jobs/{jobId}' }` (through the history, or the Job when opened directly). Both turn the bell off and clear the header when left. **Reason:** one close check; the smallest change to 3.8-T2 code.
3. **Estimate sheet: C1.** `EstimateSheet` (in `features/estimates/`): inputs `company` (logo link, business name, phones, address), `heading` (`null` → "Number and date after Save"; else the number, the status chip and "Created MM/DD/YYYY"), `title`, `customer` (name, address, phone or none), `editable`; the `items` model. Top to bottom as the layouts: the company block (the logo `<img>` from `logoUrl`, never stored, read each time the form opens; on no logo or a broken link the initials on light blue, as the Company profile preview), a divider, the heading, the Job title with the `titleEnd` slot, the For card (no input look), "Items", the rows (a read-only look of the My Items row: S or M badge, name, price, Taxable or Not taxable chip; the editable row is 4.2), two `.empty-row` grey rows when `editable` and empty, **Add item** (filled blue, full width, only when `editable`; does nothing until the picker of 4.2), the grey totals panel: Subtotal = Σ unit price × quantity, Tax $0.00, Total = Subtotal (until 4.3). **Reason:** the card's one form for two ways and the 4.5 reuse.
4. **Saving and closing:** the page wraps the sheet and the shared `FormFooter` (Cancel, Save, "Discard changes?" with Keep editing first) in one `<form>`; Save is inactive with no items (`canSave`) and while the request is on its way (`busy`), and a `sending` flag stops a second request on a double tap. "Changed" means there are items. While changed, the page holds one `OverlayHistory` entry (`enter` when items appear, `leave` when they are gone), so Back asks and the URL stays; Back with no changes returns to the Job. Closing (Cancel or "‹ Job" with no changes, Discard, `job.locked`) first gives the Back entry back (`exit()`), then goes back to the Job through `AppHistoryService.back` (the Job's own entry, so "‹ Home" or "‹ Jobs" on it stays right), or opens the Job in place of the form when the form was opened directly. Save and `estimate.already_exists` also `exit()` first, then open the Estimate with `replaceUrl`, so the history is Job → Estimate. `exit()` waits for the router to handle its own step back, so the next navigation is not undone by it. **Failures:** no signal, a `500`, a `400` with no `jobId` code (an `estimate.item_*` or an unreadable body): the danger banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." at the top, with **Try again** (the same items), items and totals kept. `400` with `job.locked` or `job.completed_locked` on `jobId`: no banner, back to the Job, which reads itself again. `409 estimate.already_exists`: no banner, the Job read again (`EstimateService.job`) and its Estimate opened; if that read fails or shows no Estimate, the save banner. **`409 resource.changed_elsewhere`: D1** (developer decision), with one new test in `estimate-form-page.spec.ts`: the amber banner with Reload and the items kept; Reload reads the Job again; with no Estimate on it the banner closes and a second Save opens the saved Estimate; with an Estimate on it, that Estimate opens. A failed read of the Job or the profile shows the centred "Couldn't load…" with Try again and no active Save. **Reason:** the tests and Andriy's 5a.
5. **The nine `estimate.item_*` codes:** not added. The form has no field to show them on until the Line item rows of 4.2, so an item error on create shows the general save banner. Written to `deferred-work.md` for 4.2 (add the codes to `ErrorCodes` with their texts, regenerate the client, show each under its row). **Reason:** Andriy's item 1 asks for it "in the form task", but here it would add texts no screen shows.
6. **The Estimate part:** after Visits on the Job screen, heading "Estimate". No Estimate: "No estimate yet." and the blue text button **Add estimate**, only on an Active Job (`canAdd`); it opens `estimates/new` of this Job. An Estimate: one row button named "Estimate E-0001…": the number in bold and "Created 12/01/2026" on the left, the Subtotal over the chip on the right, then ›; it opens `estimates/{id}`. **Reason:** the layouts and the tests note's proposal (the server refuses an Estimate for a Completed or Canceled Job).
7. **How to check it by hand** (the developer signs in; nothing typed by me):
   - `docker compose up --build` from the repo root; the app at http://localhost:4200, the API at http://localhost:5000, Swagger UI at http://localhost:5000/swagger.
   - A Provider with a business name, two phones and an address (More → Company profile), a Customer with a phone, and an Active Job with a Visit.
   - Chrome DevTools at 360 px wide; then Chrome Settings → Appearance → Font size "Very large" (or zoom 200%) for the large-text check. Compare with the PNGs: `job_no_estimate`, `estimate_new_empty`, `estimate_discard` (add nothing; the dialog needs items, so it is seen only in the tests until 4.2), `estimate_save_error` (tests only, same reason), `estimate_large_text`, `estimate_long_text` (a long business name and Job title).
   - Save stays inactive in the app until the picker of 4.2. To see the Job's Estimate row and the Estimate screen, create one in Swagger UI: (1) call `POST /api/auth/sign-in` in Swagger UI with the same account (the app keeps its access token only in memory, so it cannot be copied) and copy `accessToken` from the answer; (2) **Authorize** with it; (3) `POST /api/jobs/{jobId}/estimates` with the Job id from the app's URL and the body `{ "items": [ { "name": "Lawn mowing and edging", "unitPrice": 65, "type": "Service", "taxable": false, "quantity": 1 } ] }`, answer `201`; (4) reload the Job screen: the row shows "Estimate E-0001", the date, $65.00 and Draft; tap it: the read-only Estimate screen with the tab bar. Compare with `job_with_estimate` and `estimate_saved`.
8. **PR size and split.** 3.8-T2 build is the closest (a new feature, a shell change, a part on another screen): +1,700 lines with its note, split into two stacked PRs. This one has two screens, the shared sheet and its styles, so about **+2,000** with this note and the new test. **Two stacked PRs**, by commits that each compile: **(1)** this note, `EstimateService`, the Estimate status registry, the Estimate part on the Job screen, the routes, the full-screen shell, `HeaderBack.run` and the updated route test (about +650); **(2)** on top of it: the initials move, `FormFooter.canSave`, `OverlayHistory.exit`, the sheet, the Estimate screen, the form with the `resource.changed_elsewhere` test, `deferred-work.md` (about +1,350). Each PR has one or two meaningful commits (developer decision). If (2) goes over about 1,200, it splits once more: **(2a)** the sheet and the Estimate screen, **(2b)** the form.

## 5. Risks and impact
1. **Back and the history (the riskiest tests):** the form's Back entry, `exit()` before `replaceUrl`, and the router's popstate in a `setTimeout`. A wrong order leaves the form in the history (Back from the Estimate reopens the form) or undoes the next navigation. The Back tests of the form and the shell test run first.
2. **Shared code:** the shell, the header, `FormFooter` and `OverlayHistory` are used by other screens; every change is opt-in (`fullScreen`, `run`, `canSave`, `exit`), and their existing tests must stay green.
3. **Only one existing test changes** (`provider-routes.spec.ts`); if another one turns red, the build stops and asks.
4. **Save is never active in the app until 4.2:** the save, failure and dialog flows are checked only by the tests; the Swagger steps cover the Estimate row and screen.
5. **The logo link lasts 15 minutes:** a form left open longer shows the initials when the image fails, as the Company profile preview does.
6. **Item errors show a general banner** until 4.2 (decision 5); the server still refuses a bad item, so no bad data is saved.
7. **Data isolation** is the endpoints' job (4.1-T1); the client sends only the Job id of the URL and the Provider id of `/api/me`. Customer names and addresses are not logged.

## 6. Technologies
- Angular – 22.2.4 (signals, `rxResource`, the router), TypeScript – 6.0.3, RxJS – 7.8.2, SCSS with the design tokens.
- Vitest – 5.0.5, jsdom – 30.1.3; `RouterTestingHarness`, `SpyLocation`.
- NSwag-generated client (`EstimatesClient`, `JobsClient`, `ProvidersClient`) – 14.7.1; no regeneration.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements (open from the layouts):** which story owns the saved, read-only Estimate screen: 4.1, as the card draws it, or P-14 Document view in 4.4? Doesn't block this build.

## 8. Estimate
2 Hours, compared with 3.8-T2 build (25 tests, a new feature, a shell and header change, a part on the Job screen: about +1,700 lines, actual 1 h 10 min without the manual check). This one has 36 tests plus one, two screens and a shared sheet, about +2,000 lines, and the manual check with Swagger.

- design note – 15 min;
- service, status registry, Estimate part, routes, shell, header – 20 min;
- sheet, Estimate screen, form, history and failures – 45 min;
- checks, reviews and fixes – 20 min;
- manual check, screenshots, handoff – 20 min.

## 9. Progress
### 4.1-T2, step 3 (build)
- **2026-12-01, done** as in section 4, on `task/estimate-form-build-#345`, in three commits: (1) the Estimate part on the Job screen, `EstimateService`, the Estimate status registry, the routes, the full-screen shell and `HeaderBack.run`; (2a) the shared Estimate sheet (with `EstimateLine` and `EstimateTotals`) and the read-only Estimate screen; (2b) the new Estimate form, `FormFooter.canSave`, `OverlayHistory.exit()`, the bmad-build spec and the deferred work.
- **Tests:** the 36 tests of 4.1-T2 pass as written. New: the `resource.changed_elsewhere` test (the developer's decision: the amber banner with Reload), the `estimate.already_exists` fallback, a navigation that does not happen, `/api/me` with no Provider id, the full-screen rail at 1024 px, and `estimate-sheet.spec.ts` (totals with a quantity and cents, the row content, the broken logo). 2,665 tests in all.
- **Existing tests changed (2):** `provider-routes.spec.ts` (the router's screens now include `jobs/:jobId/estimates`) and `job-page.spec.ts` "shows the Job card, Customer and Visits …": it no longer expects no "Estimate" heading, because the Job screen now has the Estimate part (developer decision; the tests note said none would change).
- **Added during the build:** `estimate-sheet.scss` was over the 5 kB budget, so the read-only Line item row and the totals became `EstimateLine` and `EstimateTotals` (same look). The manual check at 200% text found the shared header cutting "‹ Job" to "‹ J…" and Save cut at the screen edge: the worded back now takes its own row above the title, and Cancel and Save stack, both below about 20 rem and 14 rem (container queries; the normal size is unchanged, and the Job screen's "‹ Jobs" gets the same fix). The Line item row keeps the chip right of the price at normal text and, at large text, puts the badge on its own row so words and amounts are not cut.
- **Differences from the layouts:** at 200% text the badge sits above the item name (the layout keeps it on the left) and Cancel and Save are stacked (the layout keeps them side by side); both so nothing is cut.
- **Reviews:** bmad-build review (27 findings) and bmad-review (32 findings): fixed within scope; deferred to `deferred-work.md`: the nine `estimate.item_*` codes (4.2), the other Estimate status chips, a timeout for `OverlayHistory.exit()` (unverified), and a not-found state for a missing Job or Estimate.
- **Manual check** (local stack, 360 px and 200% text, screenshots kept out of the repository): `job_no_estimate`, `estimate_new_empty`, `estimate_large_text`, `job_with_estimate` and `estimate_saved` match, with the Estimate made in Swagger UI. Save, its failures and "Discard changes?" are checked only by the tests until the picker of 4.2. Known, not this task: at 200% text the Job card's chip and the bottom bar overflow (the bar bug of 3.8-T2).
- **PR size:** part 1 +343 / −37 (with this note, +190 more), part 2a +878 / −36, part 2b +797 / −12 plus this section and the rules lines: three stacked PRs, since part 2 was over 1,200.
- **Actual:** about 1 h 10 min (2026-12-01, 17:13–18:25), including the three stops and both reviews; the estimate was 2 h.

## 10. Review fixes (mentor, PR #369)
Four points from the mentor's review of part 2b, fixed on the same branch in new commits, each with a test that failed first.

1. **`OverlayHistory.exit()` had no fallback.** It waited for a router event after `Location.back()`; with none, `leaving` stayed `true`, Save and Cancel stopped reacting and the pending task was never released. It now resolves after `OVERLAY_EXIT_FALLBACK_MS` (3 s) anyway. The fallback also stops waiting for its own `popstate`, so the Provider's next Back is not swallowed, and when history did not move at all the page keeps its entry instead of adding a second one. The router answers at once today, so the fallback is a guard for a later Angular version.
2. **Reload of the conflict banner read only the Job.** `409 resource.changed_elsewhere` comes from the Provider's version (the profile, the tax or another new Estimate), so the company block stayed old. Reload now reads the Job and the profile together (`forkJoin`, as on open). The Job alone decides whether the form is left, so a failed profile read does not block opening an Estimate the Job now has; otherwise it keeps the banner.
3. **The Job was checked only on Save.** A Canceled or Completed Job, or one that already had an Estimate (a stale or direct URL), showed a normal form. The form now checks the Job as soon as it is read and leaves the way Save does, with no new texts: back to a Canceled or Completed Job, or that Estimate in place of the form (`replaceUrl`). The skeleton stays until then, so nothing can be typed. Reload applies the same rule. If that navigation does not happen, "Couldn't load…" shows with Try again.
4. **`container-type: inline-size` on the `FormFooter` host.** With size containment the host has no width of its own, so a row or shrink-to-fit parent could squeeze it to 0. Moving the containment to an inner wrapper would keep the same risk, because the wrapper would have no intrinsic width either. So the container query is gone: Cancel and Save are a wrapping flex row whose basis puts the wrap at the same 14rem (two bases and the gap). At normal text they sit side by side as before; at 200% text on a phone each takes a whole row, Cancel first. `FormFooter` is used by My Items (`ItemForm`), the Customer form, New job, the Visit sheet (each in the sheet's `.footer`, a block) and the new Estimate form (in `StickyActionBar`'s `.content`, a block). Every parent is a block, so the footer's width never depended on its content there.

Review (bmad-review: adversarial, edge case, verification gap) found the swallowed Back after the fallback, the profile read that could block opening the Estimate, and missing tests. These are fixed. Deferred to `deferred-work.md`: the router's late answer after the fallback, the words shown when the navigation away does not happen, and a log line for the fallback.

### QA findings (PR #369)
The QA session tested the build at 360 px, at 150% text and at 200% text (180 × 400, or a 32 px default font). Two cases failed; both are fixed in a new commit:

- **The Estimate row on the Job screen broke the number letter by letter at large text.** The left side could shrink to nothing while the Subtotal and the chip kept their width, and the number allowed breaks anywhere. Now the row is a size container (it is `width: 100%` in a block, so its width never comes from its content) and under 16 rem the two sides stack, as the Line item rows do: "Estimate E-0001" and "Created …" take the whole width, the Subtotal and the chip go under them, and › stays on the right. The number and the date break only between words, and the Subtotal never wraps. A 360 px phone at normal text gives about 18.6 rem, so the layout `job_with_estimate_360` is unchanged.
- **On the Estimate screen at 200% "Not taxable" stuck out of its Line item card.** In the stacked row the chip now has `max-width: 100%` and may wrap between its words, with a radius of half a line, so one line keeps the pill shape. Normal text is unchanged.

Answers to the QA questions:

1. **Layout or build at large text?** The build is the reference: side by side does not fit at 200% on a phone, so Cancel and Save stack (Cancel first) and the S or M badge sits above the name. The layout `estimate_large_text_360` is not redrawn.
2. **Was the footer stacked at 200% before?** No. The stacked footer at large text came with this task (review point 4 above); at normal text it is as before.
3. **Phones and words at large text.** In the For card and the company block a word now breaks only when it alone is wider than the line. A phone is drawn as two parts, "(555)" and "234-5678", each kept whole: a phone that fits its line never wraps. At 200% on a phone it cannot fit (about 240 px of text in a For card about 166 px wide), so it wraps only after the area code, never at the hyphen or inside the digits.
4. **Should the Estimate row stack at large text?** Yes, fixed as described above.
5. **The For card's address.** It is the Job's own address as the server gives it (`JobResponse.address`), the same line the Job screen shows. A Job made "without its own address" got one from the New job form, which fills an empty Address with the first Customer's first Address (3.x). The form never falls back to the Customer's address itself.

Not this task: the bottom tab bar at 200% (the shell) and the "Confirm your email…" banner at 200% are other components, reported to the team; Subtotal and its amount on two lines at 200% stay as they are.

