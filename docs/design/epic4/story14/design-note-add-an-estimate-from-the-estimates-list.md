# Design Note: 4.14-T1. Add an Estimate from the Estimates list, with Choose job
**Task:** [4.14-T1 Add an Estimate from the Estimates list, with Choose job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/420) (Story 4.14: "Add an Estimate from the Estimates list", #357)  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-07

## 1. What this touches
**Add estimate** on the Estimates tab (a "Coming soon" stub from 4.13-T2) opens the 4.1 Estimate form with no Job yet. A new **Job \*** field on top opens **Choose job**, a bottom sheet listing the Active Jobs that can still take an Estimate. The task has three steps, each with its own branch and PR, as in 4.13-T2: **(A)** this note and the layouts, **(B)** the failing tests (server and client), **(C)** the build.

- **Server (`GET /api/jobs`, 3.7-T1):** each list item gets `hasEstimate`, read in the same query. There is no `canAddEstimate` flag: the client works the rule out, as 4.5-T1 does on the Job screen (its decision C2). There is no new endpoint: Save calls `POST /api/jobs/{jobId}/estimates` with the chosen Job.
- **Shared rule** (`shared/estimates/estimate-rules.ts`, from 4.5-T1): `canAddEstimate(status, hasEstimate)` is true for an Active Job with no Estimate. The Job screen passes `!!job.estimate`, and the list passes `hasEstimate`. Epic 5 adds the Invoice to it.
- **The Estimates tab** (`features/estimates-and-invoices/`): Add estimate reads the Jobs list first. With no Job to choose it shows the message with **OK**; otherwise it opens the form. When the read fails, a banner with **Try again** shows at the top of the tab.
- **The Estimates & Invoices header** (4.13-T2): it becomes the same as on the other More screens (My Items, Company profile, Account): the icon-only ‹ Back and the title on one row, with the bell. The worded, stacked "‹ More" and the hidden bell go. The developer asked for it (8 Dec).
- **The Estimate form** (`features/estimates/estimate-form-page/`): a second way in, with no `jobId` in the URL. It gets the Job field, the empty For card text, "‹ Estimates", a Save rule that needs a Job, and the way back to the list after Save. Opened from the Job, the form stays as it is.
- **New in `features/estimates/`:** `choose-job/` (the sheet), `choose-job-card/` (one Job), and `job-choice.ts` (pure: the filter, the order and the word search).
- **Shared:** `shared/jobs/job-list.service.ts` (`JobListService`): the one read of `GET /api/jobs`, used by Add estimate and Choose job, so a filter or a retry added to it is written once. One new component, `shared/ui/search-field/` (`app-search-field`): the label (or one only screen readers read), the magnifier and Clear search, a plain grey cross with no disc (the look of BUG-015). Choose job, the Estimates tab and the other six searches (Customers, Archived customers, Jobs, Choose customer, My Items and the Item picker) all use it, so the field is written once. With it, the Item picker gets Clear search too. The no-Job message is the shared `ConfirmDialog` in its existing `closable` look (4.3-T2): one **OK** and ✕ "Close". The failed read uses the shared `Banner` in its `danger` look.

**Not in scope:** the Invoices tab and Invoices (Epic 5), Add job from this flow, the Job's own Add estimate (4.1, unchanged).

## 2. Data flow
1. **Add estimate** on the Estimates tab: the page reads `GET /api/jobs` and keeps the items where `canAddEstimate(status, hasEstimate)` is true (Active, no Estimate).
   - **None:** the form doesn't open. "No jobs without an estimate or an invoice." / "Create a new job first." shows over the list with one **OK** and ✕ "Close". OK, ✕, Esc and the scrim all close it, and the list stays as it was.
   - **At least one:** the page opens `/more/estimates-and-invoices/new-estimate` with the return target `{ label: 'Estimates', url: <the list's URL with its ?q=> }`.
   - **The read fails:** the form doesn't open. A danger banner shows at the top of the tab, above Search estimates: "Couldn't load your jobs. Check your signal and try again." with **Try again**, which runs Add estimate again. The page scrolls to the banner and it takes the focus, so it is seen even when the list was scrolled down. It goes away when a read works or the Provider leaves the tab.
2. **The form opens** (full screen, no tab bar). It shows "‹ Estimates", the title "New estimate", and **Job \*** with "Choose job ›". It reads only the Company profile, since there is no Job yet. The sheet shows the company block, "Number and date after Save", the For card "For: Customer's data appears after Job is chosen.", the empty rows, Choose items, and Subtotal and Total at $0.00 with no tax line. **Save** is inactive.
3. **A tap on the Job field** opens **Choose job** over the form. The sheet reads `GET /api/jobs` on every opening, as the Item picker reads My Items. It keeps the same Jobs as step 1, in the server's order (newest created first), and shows a card per Job: the title in bold, the Customer's name, the address (no line when there is none), and "Next visit 12/02/2026 · Clean the ducts" when the Job has a Visit not yet over.
4. **Search** (in the browser, nothing sent): every word typed must be found, in any order, in the Job title, the Customer's name or the address. Case and accents are ignored (the shared `fold`). No match shows "No jobs found for 'faucet'." (the typed text, trimmed, as "No estimates found for 'gazebo'." on the Estimates tab) and "Jobs that already have an estimate or an invoice aren't shown."
5. **A tap on a card** closes the sheet. The form keeps `{ id, description, customerName, address, firstPhone }` from that list item. The Job field shows only the title, the title shows in bold under "Number and date after Save", and the For card fills with the name, address and first phone. No other read is needed: the list item already has these. ✕, Esc, the scrim and Back close the sheet with no change.
6. **Choosing again** replaces the Job. The Line items and quantities stay.
7. **Save** is active when a Job is chosen and there is at least one Line item. It sends `POST /api/jobs/{chosenJobId}/estimates` with the rows, as from the Job.
   - **`201`:** the form gives back its history entry and returns to the list (`backTo` the return target). The list reads `GET /api/estimates` on every visit, so the new Estimate is on top. The Job's screen shows it, and Choose job no longer lists that Job.
   - **`409 estimate.already_exists`**, **`400`** with `job.locked`, `job.completed_locked` or `job.invoiced` on `jobId`, or **`404 resource.not_found`** (the Job was taken, changed or deleted on another device): the Job field clears, the For card goes back to its empty text, and Choose job opens again with a fresh read, so that Job is gone. The Line items stay. A toast says why: "That job can't take an estimate any more. Choose another job." (wording: see question 3).
   - **A `404` without `resource.not_found`** (a bare one from routing or a proxy, not from the Job check): the Job stays, and the save banner shows with **Try again**. Only the code means the Job is gone: on this request the server returns `resource.not_found` from the Job check alone.
   - **Every other failure** (save banner, conflict banner, tax prompt, refused rows) works as it does from the Job.
8. **Close** (Cancel, "‹ Estimates", Back): "Discard changes?" when a Job is chosen **or** there are Line items. Then back to the list.


## 3. Alternatives

### A. How Choose job knows which Jobs can take an Estimate
#### Option A1: `hasEstimate` on each Jobs list item, and the rule in the client
- **Pros:**
  - The same approach as 4.5-T1 (decision C2): the response says what the Job has, and the client helper says what that allows. The Job screen and Choose job use one helper.
  - The smallest server change: one boolean in the existing query. No handler change and no new port method.
  - The server's create checks stay the authority. If the client ever lists a Job by mistake, Save is refused and the form asks for another Job (data flow 7).
- **Cons:**
  - Differs from the card, which asks for `canAddEstimate` on the list and a server test with the Invoice stubbed true. There are no Invoices before Epic 5, so that test moves to Epic 5.
  - Epic 5 adds `hasInvoice` to the list item and to the helper, as it must already do for the Job screen (4.5-T1, risk 2).
#### Option A2: `canAddEstimate` on each Jobs list item, worked out on the server (as the card asks)
- **Pros:**
  - The Invoice part could come from the 4.5-T1 port now, through a new batch method, so the stubbed-true test could be written.
- **Cons:**
  - A second form of the rule next to the 4.5-T1 client helper, which reads `status` and `estimate` on the Job screen.
  - A new method on a port that does nothing until Epic 5, and a handler change.
#### Option A3: a new endpoint for the Jobs that can take an Estimate (`GET /api/jobs/for-estimate`)
- **Pros:**
  - Sends only the Jobs the sheet shows.
- **Cons:**
  - A new endpoint, controller action, query, reader and tests for a filter the list can carry in one field.

### B. The form's URL from the list
#### Option B1: a new route `/more/estimates-and-invoices/new-estimate` that loads the same `EstimateFormPage` with `data: { fullScreen: true, fromList: true }`
- **Pros:**
  - One form, as the card asks ("the Job from the route stays as it is for the Job screen").
  - The URL is under More, as the list is. "‹ Estimates" and the way back after Save use the return target that 4.13-T2 already uses.
- **Cons:**
  - The form's `jobId` becomes a signal: from the route, or from the chosen Job. Its uses (the draft key, Save, the conflict reload) read the signal.
#### Option B2: `/estimates/new` at the top level
- **Cons:**
  - A new top-level route in `provider-routes.ts` for one screen, with no tab of its own.
#### Option B3: choose the Job first, then open `/jobs/{jobId}/estimates/new`
- **Cons:**
  - Doesn't match the story: the form opens first with "Choose job ›", and the Job can be changed with the items kept.

### C. When the Jobs are read
#### Option C1: the tab reads them on Add estimate (for the no-Job message), and the sheet reads them again on each opening
- **Pros:**
  - Add estimate needs the read anyway: the form must not open when no Job can take an Estimate.
  - The sheet is always fresh, so a Job taken on another device is gone the next time it opens (the card's "Job taken meanwhile" case).
  - Same as the Item picker, which reads My Items on each tap.
- **Cons:**
  - Two reads in a row when the Provider taps the field right away (Choose job opens only on a tap, never on its own).
  - `GET /api/jobs` returns every Job, Completed and Canceled too, with no paging (3.7-T1), so each read grows with the Provider's history (risk 10).
#### Option C2: pass the tab's list to the form in the router state
- **Pros:**
  - One read fewer when the Provider taps the Job field right away.
- **Cons:**
  - Stale after a failed Save, exactly when Choose job opens again, and lost on reload and after the trip to Tax & Time zone. The sheet would need its own read anyway, so the same data would come two ways.

### D. Choose job: a sheet or a full-screen panel
#### Option D1: the shared `Sheet` (bottom sheet with the title and ✕, as the Item picker; a centred dialog from 1024 px)
- **Pros:**
  - Matches the story ("a bottom sheet over the form") and mockup 2. The Item picker over the same form is built the same way.
#### Option D2: a full-screen panel like Choose customer (3.2)
- **Cons:**
  - Differs from the story and the mockups.

### E. The no-Job message
#### Option E1: `ConfirmDialog` with a new `single` look: the title, the text and one **OK**; OK, Esc and the scrim all close it
- **Pros:**
  - Matches mockup 6 exactly (no ✕).
- **Cons:**
  - Touches shared code: one more optional input and its tests, for a look that differs from `closable` only by the ✕.
#### Option E2: the existing `closable` look (one main button and ✕ "Close", 4.3-T2 "Set up tax rate")
- **Pros:**
  - No shared code changes: the dialog is used as it is, with its focus (on **OK**), `inert` and scrim rules.
  - The same look as the other one-button dialog in the app ("Set up tax rate").
- **Cons:**
  - Mockup 6 has no ✕. Both buttons only close the dialog, so the extra ✕ does no harm.

### F. Search words
#### Option F1: every word must be found in "title + Customer's name + address", in any order
- **Pros:**
  - The card's "duct" + a Customer's first name finds the Job. Same rule as `searchEstimates` (4.13-T2).
#### Option F2: the whole text as one string in one field (as the Jobs tab)
- **Cons:**
  - Fails the card's "every word, any order".

### G. When the Add estimate read fails
#### Option G1: the shared toast "Couldn't load. Check your signal and try again."
- **Pros:**
  - Shows next to Add estimate, where the thumb is. Nothing stays on the page.
- **Cons:**
  - It goes away by itself, maybe before it is read, and has no Try again.
  - Its white card has no edge over the white Estimate cards (shadow only).
#### Option G2: the shared danger banner at the top of the tab, with Try again
- **Pros:**
  - Stays until the next read works, and Try again repeats Add estimate in one tap.
  - The same pattern as the other failed actions (Delete job, Delete item).
- **Cons:**
  - It is at the top while Add estimate is at the bottom: the page must scroll to it and focus it.

## 4. Chosen approach and why
1. **Which Jobs: A1.** The developer chose it. It's the 4.5-T1 approach: `hasEstimate` on the list, one client helper for both screens, and the server's create checks as the authority. It differs from the card (risk 2).
2. **URL: B1.** One form for both ways in, and the return target of 4.13-T2 gives "‹ Estimates" and the way back.
3. **Reads: C1.** The developer chose it. Add estimate has to read the Jobs before the form opens, and Choose job reads them again on each opening, so the Provider always picks from a fresh list and a Job taken meanwhile is gone with no extra code. Neither read is expected to be heavy for a one-person business; the list size is risk 10. Both go through the shared `JobListService`.
4. **Sheet: D1.** Matches the story and the mockups.
5. **Message: E2.** The developer chose it: no shared code changes, and the same look as "Set up tax rate". Both **OK** and ✕ just close it.
6. **Search: F1.** Matches the card, same rule as the Estimates tab.
7. **Failed read: G2.** The developer chose it (8 Dec), after comparing both on 360 px mockups: it doesn't go away before it is read, it has Try again, and it matches the other failed actions.

### 4.1 Differences from the mockups, with the choice
- **Tax line with no items (mockup 1: "Sales tax (8.25%) $0.00"):** hidden, as Story 4.3 and the built form (card's Open 3).
- **"Estimate" above "Number and date after Save" (mockups 1 and 3):** not shown, as the built form (4.1-T2): the meta line, then the Job title in bold once a Job is chosen (card's Open 2).
- **"For Paul Smith" on one line (mockup 3):** the built For card, with "For" as its label and the name under it, as from the Job.
- **"‹ Estimates" and the title on one row (mockups 1–3):** the shell's worded back as built: one row while the whole "‹ Estimates" fits beside the centred title, else "‹ Estimates" on a row of its own and the title centred under it, with even spacing. Changed by BUG-018 (`design-note-new-estimate-back-in-full.md`): the header used to keep one row down to 20 rem and cut the word to "‹ Estima…" on narrow phones. The layouts of this story are redrawn with the title centred.
- **Names (mockups and card):** our own made-up names.
- **✕ on the no-Job message (mockup 6: OK only):** shown, as the shared `closable` look (decision 5).
- **The Estimates & Invoices header (4.13-T2 layouts and mockup 6: "‹ More" over the title):** the same header as the other More screens (‹, the title and the bell on one row). The developer asked for it (8 Dec).
- **No-match text (mockup 5, the card and #357: "No jobs found."):** "No jobs found for 'faucet'.", with the typed text. The developer chose it (8 Dec), to match `epics.md` on `main` (BA decision of 2 Dec) and the Estimates tab.

## 5. Risks and impact
1. **The form gets a second way in:** `EstimateFormPage` is about 1,100 lines and serves new and edit. A `jobId` that can be empty touches the draft key, Save, the conflict reload and "already exists". All its current tests must stay green unchanged. Every new branch is behind `fromList`.
2. **Differs from the card:** #420 asks for `canAddEstimate` on the Jobs list and a server test with `HasInvoice` stubbed true. This note sends `hasEstimate` and keeps the rule in the client helper (decision 1), so the Invoice test moves to Epic 5. The issue author should know before the review.
3. **Epic 5:** when Invoices exist, the Jobs list item must get `hasInvoice` and the helper must add `&& !hasInvoice`. Until then a Job with an Invoice would be listed in Choose job, and Save would be refused with `job.invoiced` (the form clears the Job and reopens the sheet). The helper's comment and `deferred-work.md` say so, next to the 4.5-T1 entry.
4. **Contract:** `hasEstimate` is a new required field. The spec helpers that build `JobListItemResponse` (`jobs.testing.ts`, Home) need it, as test data only. The Jobs tab doesn't show it (FR24).
5. **Feature boundaries:** `estimates-and-invoices` loads `EstimateFormPage` from `features/estimates` through a lazy `loadComponent` in its routes. The client rules allow lazy feature references only from `app.routes.ts` and `provider-routes.ts`. The other way is a `provider-routes.ts` entry `more/estimates-and-invoices/new-estimate` before `more`, which keeps the rule. **Chosen:** the `provider-routes.ts` entry (as `jobs/:jobId/estimates` is added there), so no rule is broken.
6. **Order within a day:** `CreatedOn` is a date, so Jobs of the same day keep the list's stable order (by id), not the time of creation. This is the same as the Jobs tab.
7. **Race:** a Job can be taken between the sheet's read and Save. The server refuses, and the form clears the Job and reopens the sheet (data flow 7). Nothing is lost.
8. **Personal data:** names, addresses and phones are only shown, never logged. The list is the signed-in Provider's only (3.7-T1 isolation), and the new projection stays inside the same filtered query.
9. **PR size:** step C may reach the 1,000-line limit (the form changes and their spec). If it does, the server goes in its own PR before the client.
10. **Large Jobs list:** `GET /api/jobs` has no paging and returns every Job, Completed and Canceled too. Add estimate and each opening of Choose job read it in full, so for a Provider with a long history it becomes a heavy request on a slow network. A filtered endpoint (A3) or paging would fix it; both are outside this task.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core 10.0, EF Core 10.0.14 (no migration).
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3, RxJS 7.8.2, SCSS.
- Vitest 5.0.5, jsdom 30.1.3.
- Google Chrome headless for the PNGs.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** "Next visit": the earliest Visit not yet over, as on the Jobs list, with no line when every Visit is over (card's Open 1)? Proposed: yes.
- **Acceptance criteria:** The title "New estimate" and "Number and date after Save" with no "Estimate" heading above it, as the built form (card's Open 2; the mockups show "Estimate")? And the tax line hidden with no items, as Story 4.3 says (card's Open 3)? Proposed: yes to both, as already built.
- **Acceptance criteria:** When the chosen Job is taken on another device before Save, is the toast "That job can't take an estimate any more. Choose another job." right?

## 8. Estimate
About 4.5 hours.

- layouts (9 screens) – 0.75 h;
- failing tests, server and client – 1 h;
- server build (`HasEstimate` in the list query and the contract) – 0.25 h;
- client build (route, tab, form's list mode, Choose job and its card) – 1.5 h;
- the Estimates & Invoices header and its tests – 0.25 h;
- checks at 360 px and 200% text, full checks and reviews – 0.75 h.
