# Design Note: 5.6-T1. Add an invoice from the Invoices list, with Choose job
**Task:** [5.6-T1 Add an invoice from the Invoices list, with Choose job](https://github.com/Reenbit/camp-2026-mmartsinko/issues/528) (Story 5.6: "Add an invoice from the Invoices list", #438)  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-11

## 1. What this touches
**Add invoice** on the Invoices tab (a "Coming soon" toast from 5.5-T2) opens the shared document form in its Invoice kind with no Job yet. The **Job \*** field on top opens **Choose job**, the bottom sheet of 4.14, which lists the Active Jobs with no Estimate and no Invoice. It is the Invoice twin of 4.14-T1 (the same flow for an Estimate). The task has three steps, as 4.14-T1 had: **(A)** this note and the layouts, **(B)** the failing tests, **(C)** the build.

- **Server (`GET /api/jobs`, 3.7-T1):** each list item gets `hasInvoice` (an Invoice in any status), read in the same query as `hasEstimate`. There is no new endpoint: Save calls `POST /api/jobs/{jobId}/invoices` (5.2-T1).
- **The Estimate side gets fixed too:** Choose job and Add estimate pass `false` for `hasInvoice` today (4.14-T1, risk 3). A Job with an Invoice is listed for an Estimate, and Save is refused with `job.invoiced`. With `hasInvoice` they stop listing it.
- **The Invoices tab** (`features/estimates-and-invoices/`): Add invoice reads the Jobs, then opens the form, shows the no-Job message, or shows the banner, as Add estimate does. Both Adds share one check, and the banner remembers which Add failed.
- **The form** (`shared/documents/document-form-page/`): a new mode `invoiceFromList`, the Invoice twin of `fromList`. The form's `kind` ('estimate' or 'invoice') is derived from its mode today, so `invoiceFromList` has `kind` 'invoice'. The places that change:

  | Place in the form | `fromList` (Estimate) today | `invoiceFromList` |
  | --- | --- | --- |
  | Mode from the route (`formModeOf`) | `data.fromList` | `data.fromList` with `kind` 'invoice' (checked before the plain Invoice rule) |
  | `kind`, words, tax pop-up text | estimate | invoice |
  | The Job's id (`jobId`) | the chosen Job | same |
  | Origin and header back (`listOriginOf`) | return target, "‹ Estimates" | return target, "‹ Invoices" |
  | Data read when the form opens | the profile only | same |
  | The For card, the title, the empty For text | from the chosen Job | same |
  | Save is active | Job chosen and items | same |
  | The Job field in the template (`document-form-page.html`) | shown | shown |
  | Opening Choose job | allowed in `fromList` | allowed in both |
  | The draft kept over the trip to Tax & Time zone | `keepChosen` and `takeChosen`, always kind 'estimate' | the same with `kind` 'invoice' |
  | Restoring the draft | `takeChosen(mark)` | the same, for the Invoice kind |
  | Cancel, ✕ and Back | "Discard changes?" with a Job or items, then back to the origin | same |
  | Save request | `documents.create(jobId, rows)` | `documents.createInvoice(jobId, rows)` |
  | After Save | back to the origin; the list re-reads | same, so the Invoices list shows the new Invoice on top |
  | Reload of the conflict banner | profile only | same |
  | The Job was taken (`isLocked`, `estimate.already_exists`, `404 resource.not_found`) | clear the Job, toast, Choose job opens | `isLocked`, `invoice.already_exists`, `invoice.estimate_exists`, `404 resource.not_found`; same actions |
  | The toast text | "That job can't take an estimate any more. Choose another job." | "That job can't take an invoice any more. Choose another job." |
  | Existing document on `estimate.already_exists` (`openExisting`) | opens the Estimate | does not apply to an Invoice |
  | Row limit text | estimate words | "An invoice can have up to 20 items." (already by `kind`) |

- **New and changed shared code:** `NEW_INVOICE_FROM_LIST_URL` and `INVOICES_LIST_URL` (the default back target, `?tab=invoices`) in `shared/estimates/estimate-urls.ts`, next to their Estimate twins; the route entry in `provider-routes.ts` next to the new Estimate one; `jobsToChoose(items, kind)` in `job-choice.ts`; a `kind` input on Choose job; `JOB_TAKEN_MESSAGE` by kind; `keepChosen` and `takeChosen` with a `kind`; the `jobListItem` test helper with `hasInvoice: false`.
- **The Estimate form from the list and the Job screen** stay as they are. All their specs must pass unchanged.

**Not in scope:** the Invoice screen and link (5.3), Edit (5.7), Delete (5.8), the Invoices tab itself (5.5-T2). A Job with an Approved Estimate whose Invoice was deleted is not listed in Choose job (the BA agreed on 11 Dec).

## 2. Data flow
1. **Add invoice** on the Invoices tab: the page reads `GET /api/jobs` and keeps the items where `canAddInvoice(status, hasEstimate, hasInvoice)` is true (Active, no Estimate, no Invoice). It stays busy until the form has opened (or not), so a second tap on either Add is ignored.
   - **None:** the form doesn't open. "No jobs without an estimate or an invoice." / "Create a new job first." shows over the list with one **OK** and ✕, the same dialog as Add estimate. The list stays as it was.
   - **At least one:** the page opens `/more/estimates-and-invoices/new-invoice` with the return target `{ label: 'Invoices', url: <the list's URL with its tab and ?q=> }`.
   - **The read fails, or the form does not open:** the danger banner above the open tab's list: "Couldn't load your jobs. Check your signal and try again." with **Try again**. The page remembers which Add failed (`failedAdd`: 'estimate', 'invoice' or none), and Try again runs that Add again.
   - **The tab guard:** the form and the message open only when the open tab is still the one where Add was tapped, and has not changed since the tap (not even away and back). Otherwise nothing opens. Try again on the other tab only takes the banner away when its read works.
2. **The form opens** (full screen, no tab bar): "‹ Invoices", the title "New invoice", and **Job \*** with "Choose job ›". It reads only the Company profile. The sheet shows the company block, "Number and date after Save · Due on receipt", the For card "For: Customer's data appears after Job is chosen.", the two empty rows, Choose items, and totals at $0.00. **Save** is inactive.
3. **A tap on the Job field** opens **Choose job** over the form. It reads `GET /api/jobs` on every opening and lists the Jobs that `canAddInvoice` allows, in the server's order (newest first). A card per Job as in 4.14: the title, the Customer's name, the address, the next Visit.
4. **Search** (in the browser): every word, any order, in the title, the Customer's name or the address; case and accents ignored. No match: "No jobs found for 'fence'." and "Jobs that already have an estimate or an invoice aren't shown."
5. **A tap on a card** closes the sheet. The Job field shows the title, and the For card fills with the Customer's name, address and first phone, all from the list item. Choosing another Job replaces it and keeps the items.
6. **Save** is active with a Job and at least one item. It sends `POST /api/jobs/{chosenJobId}/invoices`.
   - **`201`:** the form goes back to the Invoices list (`backTo` the return target). The list reads `GET /api/invoices` on a new visit, so the new Invoice is on top. The Job screen shows it, with "No estimate." and no Add estimate (5.2).
   - **The Job was taken** (`409 invoice.already_exists`, `400` with `invoice.estimate_exists`, `job.locked` or `job.completed_locked` on `jobId`, `404 resource.not_found`): the Job field clears, the For card goes back to its empty text, Choose job opens again with a fresh read, and the items stay. A toast says: "That job can't take an invoice any more. Choose another job."
   - **A bare `404`** (no `resource.not_found` code, from routing or a proxy): the Job stays and the save banner shows with **Try again**.
   - **`409 resource.changed_elsewhere`:** the conflict banner with **Reload**, which reads the profile (the chosen Job is checked by Save), as from the Estimates list.
   - **Every other failure** (tax rate required, refused rows with the invoice words, save banner) works as in the Invoice form from a Job.
7. **Close** (Cancel, "‹ Invoices", Back): "Discard changes?" when a Job is chosen or there are items. Then back to the list and its tab and search.
8. **The trip to Tax & Time zone** ("Set up tax rate" → Go to Settings): the items and the chosen Job are kept as a draft of the Invoice kind and come back on return. An Estimate draft and an Invoice draft never meet.
9. **The Estimates tab, now fixed:** Add estimate and Choose job for Estimates keep only Jobs with no Invoice (`hasInvoice`), so a Job with an Invoice is not offered, and Save no longer ends with "That job can't take an estimate any more."

## 3. Alternatives

### A. The form's mode for "Invoice from the list"
#### Option A1: a fifth mode `invoiceFromList`
- **Pros:**
  - The Estimate form from the list is not touched, so its specs and behaviour cannot change.
  - The change is easy to read in review: every place of the table above is added next to its twin.
  - `kind` stays derived from the mode, as today.
- **Cons:**
  - The form has about 20 places that test `fromList`. Each one must also accept the new mode. A plain `===` test that is forgotten silently treats an Invoice from the list as another mode, and the compiler does not warn (only `switch` statements with `unhandledMode` do).
#### Option A2: split "where the form was opened from" and "which document", and keep `fromList` for both
- **Pros:**
  - No place has to be repeated: `fromList` already works for both documents, and only the Estimate-specific places (the Save call, the words, the refusals) branch on `kind`.
- **Cons:**
  - Touches every `fromList` place of a form that works today, 1,564 lines, and `kind` would stop being derived from the mode.
  - A mistake would show up in the Estimate form from the list, a screen that is already in use.

### B. How the Jobs list says a Job has an Invoice
#### Option B1: `hasInvoice` on each Jobs list item, with the rule in the client
- **Pros:**
  - The same approach as `hasEstimate` (4.14-T1): the response says what the Job has, and the client helpers `canAddEstimate` and `canAddInvoice` say what that allows.
  - One boolean in the existing query. The server's create checks stay the authority.
- **Cons:**
  - Every spec helper that builds a `JobListItemResponse` needs the new required field, as test data only.
#### Option B2: a flag worked out on the server (`canAddInvoice`)
- **Pros:**
  - The rule lives in one place.
- **Cons:**
  - A second form of the rule next to the client helper that the Job screen already uses, and a different shape from `hasEstimate`.

### C. Which Jobs Choose job lists
#### Option C1: one filter for both documents (`canAddEstimate`, with `hasInvoice` now passed)
- **Pros:**
  - Nothing new in Choose job: its specs pass unchanged.
- **Cons:**
  - The two rules are equal today, but nothing keeps them equal. The Invoice form's own gate (`canAddInvoice`) could differ from the list's filter later.
#### Option C2: `jobsToChoose(items, kind)`, with `kind` defaulting to 'estimate'; Choose job gets a `kind` input
- **Pros:**
  - Each document is filtered by its own rule, the one its form uses as a gate. The default keeps the existing specs unchanged.
- **Cons:**
  - One more input on a shared component, and a few lines in each caller.

### D. The form's URL from the list
#### Option D1: a new route `/more/estimates-and-invoices/new-invoice`, loading the same form with `data: { fullScreen: true, fromList: true, kind: 'invoice' }`
- **Pros:**
  - The same shape as the Estimate one (4.14-T1, decision B1), in the same place (`provider-routes.ts`, which keeps the rule that features are loaded lazily only from there).
  - The return target gives "‹ Invoices" and the way back.
- **Cons:**
  - One more route and URL constant.
#### Option D2: the Estimate route with a query parameter for the document
- **Cons:**
  - The document would come from the URL's text, not from the route's data (`kindData`) as 5.2-T2 does for the other Invoice route.

### E. What Try again of the jobs banner repeats
#### Option E1: remember which Add failed (`failedAdd`)
- **Pros:**
  - The smallest change: the banner stays on both tabs, as the developer decided in 5.5-T2, and every Estimates test keeps what it expects.
  - It matches `deferred-work.md` of 5.5-T2: the form opens only on the tab where Add was tapped.
- **Cons:**
  - On the other tab the banner says the same general words, and Try again there only takes the banner away. This must be described in the Invoice tests.
#### Option E2: Try again follows the open tab
- **Pros:**
  - No state to keep.
- **Cons:**
  - A failed Add estimate, a switch to Invoices and Try again would open an Invoice form the Provider did not ask for. It also breaks the existing test "Try again on Invoices only takes the banner away".
#### Option E3: one banner for each tab
- **Cons:**
  - Reverses the 5.5-T2 decision (banner on both tabs) and changes the Estimates tests.

### F. The draft kept over the trip to Tax & Time zone
#### Option F1: give `keepChosen` and `takeChosen` a `kind`, as `keep` and `take` already have
- **Pros:**
  - One service, and the two documents' drafts are told apart by the kind, as for the Job-screen drafts (5.2-T2, decision 4).
- **Cons:**
  - Both methods hard-code 'estimate' today, so their callers and specs change.
#### Option F2: a second pair of methods for the Invoice
- **Cons:**
  - Two copies of the same logic.

## 4. Chosen approach and why
1. **Form mode: A1.** The developer chose it. The Estimate form from the list is in use, so it is not changed. The risk of a forgotten place is covered by the table above, one test of the Invoice kind for every row, and one predicate (`isFromList(mode)`, true for both modes) that every "no Job in the URL" test uses, so the places that mean "the form has no Job in the URL" cannot be forgotten one by one.
2. **Jobs list: B1.** The issue asks for `hasInvoice` read with `hasEstimate`, and the client keeps the rule.
3. **Choose job: C2.** Each document keeps its own rule, and the default keeps the existing specs unchanged.
4. **URL: D1.** Same shape as the Estimate route, with `kind` from the route's data.
5. **Banner: E1.** The developer chose it. It keeps the 5.5-T2 decisions and its tests. The tab guard of `checkJobsAndOpen` is widened as `deferred-work.md` of 5.5-T2 says, and the four Invoice tab-switch tests are added to this task (the developer agreed): Add invoice then a switch to Estimates opens no form and no message; a switch away and back during the check opens nothing; a failed check after a switch shows the banner on Estimates; Try again on Estimates that works takes the banner away and opens no Invoice form.
6. **Draft: F1.** One service for both documents.
7. **The two BA answers (11 Dec):** a Job with an Approved Estimate and a deleted Invoice is not listed in Choose job, and the toast reads "That job can't take an invoice any more. Choose another job."

## 5. Risks and impact
1. **A forgotten `fromList` place:** the Invoice from the list could take the Estimate's behaviour in one place (decision 1). The table is the checklist; each row gets a test, and the predicate keeps the "no Job in the URL" tests in one place.
2. **The Estimate form from the list and the Job screen change by accident:** `formModeOf`, `kind`, `keepChosen` and `takeChosen` are shared. All their current specs must pass unchanged.
3. **Rows are kept for 60 s on the Invoices tab (5.5-T2):** after Save the list must show the new Invoice on top, not the old rows. The page is a new visit, which always reads, but a test must prove it.
4. **The Job is taken meanwhile:** the server refuses, and the form clears the Job and reopens Choose job (data flow 6). Nothing is lost, as for an Estimate. This case is rare: one user per account, so it needs a second device.
5. **Contract:** `hasInvoice` is a new required field in `JobListItemResponse`. `npm run api:generate` after the server build, and the generated client is committed. The spec helpers that build a list item (`jobs.testing.ts`, Home) need it as test data.
6. **The Estimate fix is visible:** a Job with an Invoice disappears from Add estimate and Choose job for Estimates. It is the intended 4.14 behaviour, and it removes the refused Save with "job.invoiced".
7. **Personal data:** names, addresses and phones are only shown, never logged. The list is the signed-in Provider's only (3.7-T1 isolation), and the new projection stays inside the same filtered query.
8. **Large Jobs list:** `GET /api/jobs` has no paging and returns every Job, so Add invoice and each opening of Choose job read it in full (4.14-T1, risk 10). Outside this task.
9. **PR size:** step C may reach the 1,000-line limit (the form changes and their specs). If it does, the server goes in its own PR before the client.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core 10.0, EF Core 10 (no migration).
- xUnit, NSubstitute, Testcontainers.MsSql.
- NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3, RxJS 7.8.2, SCSS.
- Vitest 5.0.5, jsdom 30.1.3.
- No new packages.

## 7. Questions for the BA/QA intern
None. The BA answered both questions of the card on 11 Dec:
- a Job with an Approved Estimate and a deleted Invoice (5.8) is not listed in Choose job;
- the toast when the chosen Job is taken meanwhile is "That job can't take an invoice any more. Choose another job."

## 8. Estimate
2 hours.

- layouts (7 screens, 360 px) – 0.25 h;
- failing tests, server and client (the form, Choose job, the tab, the four tab-switch tests, the Estimates tab) – 0.5 h;
- server build (`hasInvoice` in the list query, the response and the contract) – 0.25 h;
- client build (route, Add invoice and the shared check, the form's `invoiceFromList` mode, Choose job's `kind`, the draft's `kind`) – 0.75 h;
- checks at 360 px and 200% text, full checks and reviews – 0.25 h.
