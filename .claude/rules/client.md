---
paths:
  - "src/client/**"
---

# Client rules (`src/client`)

## Tech Stack

Versions are the installed ones from `package-lock.json`, not the ranges in `package.json`. Update this table whenever a version changes.

| Technology | Version | Notes |
| --- | --- | --- |
| Node.js | 24 | `.nvmrc`, `engines: >=24` |
| npm | 12.2.1 | `packageManager` |
| Angular (core, common, compiler, forms, platform-browser, router) | 22.2.4 | |
| Angular CLI / @angular/build | 22.2.5 | |
| @angular/compiler-cli | 22.2.4 | |
| TypeScript | 6.0.3 | |
| @angular/service-worker | 22.2.4 | Production builds only; caches the app's own files, no data groups (`ngsw-config.json`) |
| RxJS | 7.8.2 | |
| tslib | 2.9.1 | |
| @microsoft/signalr | 11.0.0 | Live updates of the Provider's app (`shared/realtime/`): loaded by a dynamic `import()` in `realtime-connection.ts` only (ESLint rejects a static import), so it is a lazy chunk; its Node-only dependencies (`ws`, `node-fetch`, `eventsource`, `fetch-cookie`) are not in the browser build |
| Cally | 0.10.1 | Calendar web component (`<calendar-date>`, with atomico 1.79.2) inside the date dialog; imported only by `shared/ui/date-field/` |
| NSwag | 14.7.1 | Generates `src/app/api/generated/api-client.ts` from `openapi.json` |
| Vitest | 5.0.5 | Unit tests |
| jsdom | 30.1.3 | Test DOM |
| ESLint | 10.14.0 | |
| @eslint/js | 10.0.1 | |
| angular-eslint | 22.6.0 | |
| typescript-eslint | 8.71.0 | |
| Prettier | 3.9.10 | |
| eslint-config-prettier | 10.1.8 | |
| SCSS | — | Styles and design tokens (`src/styles/`) |
| Docker images | `node:24-alpine`, `nginxinc/nginx-unprivileged:1.29-alpine` | Node for the `dev` and `build` stages, nginx serves the production client (`web` stage) |

## Project Structure

Standalone components, no NgModules. Each feature is loaded lazily through its own `*.routes.ts`. Tests sit next to the file they test as `*.spec.ts`.

```
src/client/
├── package.json, package-lock.json   # Scripts: start, test, lint, format, api:generate, check
├── angular.json                      # Angular workspace config (`test.options.providersFile`: src/test-providers.ts)
├── tsconfig*.json                    # TypeScript config (app, spec)
├── eslint.config.js, .prettierrc     # Linting and formatting
├── nswag.json                        # Generates the API client from ../server/ServiceProvider.Api/openapi.json
├── scripts/generate-api-limits.mjs   # Writes src/app/api/generated/api-limits.ts (the Estimate limits, which the server also applies to an Invoice) from openapi.json; run by api:generate
├── ngsw-config.json                  # Service worker: the app's own files only, no data groups (never /config.json or API answers);
│                                     #   navigationUrls leave out /e/** and /i/** (the Customer's pages are never served from its cache);
│                                     #   navigationRequestStrategy "freshness": a page comes from the network first, so a new route works before the worker updates
├── .nvmrc                            # Node version
├── Dockerfile                        # Stages: dev (ng serve), build, web (nginx)
├── nginx/                            # Production server: default.conf.template (CSP img-src gets BLOB_ORIGIN; connect-src gets API_WS_ORIGIN, the API host with wss://,
│                                     #   from 15-api-ws-origin.envsh, which the image's entrypoint sources, so no setting of its own; ngsw-worker.js, ngsw.json and
│                                     #   manifest.webmanifest never cached; /e/ and /i/ (the Customer's links) with access_log off and
│                                     #   `try_files /index.html =404`, so no token reaches the log), check that API_URL and BLOB_ORIGIN are set
├── public/                           # Static files copied as is: favicon, manifest.webmanifest (HandyMate), icons/ (placeholder app icons)
├── README.md
│
└── src/
    ├── main.ts                       # Bootstrap; loads runtime config first
    ├── test-providers.ts             # The providers of every spec: REALTIME_CONNECTION null, so no spec loads SignalR (a live updates spec gives its stand-in)
    ├── index.html
    ├── styles.scss                   # Global styles
    ├── styles/                       # SCSS partials: _tokens (design tokens), _breakpoints, _fields (incl. `field-button`, the look of the date and time fields), _focus, _auth-card, _tab-page, _list-page, _document-row (the mixin of the Estimate and Invoice row of the Job screen), _see-all (the light blue "See all …" link: Home's See all jobs and Notifications' See all estimates & invoices), _functions,
    │                                 #   _search-field (the search field's look, used only by shared/ui/search-field/)
    ├── environments/                 # Build-time settings (environment.ts, environment.development.ts)
    │
    └── app/
        ├── app.ts, app.html, app.scss   # Root component
        ├── app.config.ts             # Providers: router, HTTP client with the auth interceptor, API base URL, service worker
        │                             #   (serviceWorkerEnabled: production only, not when the app starts on /e/ or /i/), AppUpdateService started at load;
        │                             #   interceptors: auth, then publicErrorBodyInterceptor
        ├── app.routes.ts             # Top-level routes: sign-in, sign-up, verify-email, onboarding, reset-password, e (the Customer's page of an
        │                             #   Estimate link, public, no guard, no shell), i (the Customer's pages of an Invoice link, the same), then the signed-in shell
        │
        ├── app-update/               # New app version: AppUpdateService (SwUpdate, check on return to the page, Reload) and the
        │                             #   "A new version is ready." banner source, provided by the signed-in shell
        ├── api/
        │   ├── generated/api-client.ts  # Generated by NSwag; never edit by hand, run npm run api:generate
        │   ├── generated/api-limits.ts  # Generated by scripts/generate-api-limits.mjs: the Estimate item and quantity limits (also the Invoice form's); never edit by hand
        │   ├── api-errors.ts         # isNotFound (404), isGone (410), isAlreadyAnswered (the Estimate's), isInvoiceAlreadyAnswered and isChangedElsewhere (409) of a failed generated client call; problemOf unwraps `cause`;
        │   │                         #   readsAgainAfterGenerate(error, fieldCode): a failed Generate link (and Paid in cash, 5.10-T2) the Estimate and Invoice screens answer by reading again
        │   ├── public-error-body.interceptor.ts  # /api/public/ only: drops a non-JSON error body, so a 404 or 410 keeps its status
        │   └── error-messages.ts     # Turns API error codes into user messages
        ├── auth/                     # Session handling: AuthService, token storage, auth interceptor (leaves /api/public/ untouched), access-token.ts (tokenAfterRefresh:
        │                             #   the interceptor's refresh or sign-in, shared with the live updates connection), auth and guest guards, return-url,
        │                             #   CurrentUserService (GET /api/me: email, Provider id, the Provider's time zone), the email-unverified banner
        ├── config/runtime-config.ts  # Reads /config.json (API URL) when the page loads
        │
        ├── features/                 # One folder for each feature, lazily loaded
        │   ├── account/              # P-26 Account (/more/account): account-page/ (Email, Change password, Sign out), change-password-form/,
        │   │                         #   change-password.service.ts, change-password-validators.ts, change-password-errors.ts, account.routes.ts
        │   ├── auth/
        │   │   ├── shared/           # Validators shared by the auth screens
        │   │   ├── sign-in/          # sign-in-page/, sign-in.service.ts, sign-in-validators.ts, sign-in.routes.ts
        │   │   ├── sign-up/          # sign-up-page/, sign-up.service.ts, sign-up-validators.ts, sign-up-errors.ts, sign-up.routes.ts
        │   │   ├── verify-email/     # verify-email-page/, verify-email.service.ts, verify-email.routes.ts
        │   │   └── reset-password/   # Forgot password and Set a new password: reset-password-page/, service, errors, routes
        │   ├── onboarding/           # P-02 after sign-up (business name and phone): onboarding-page/, service, validators, errors, routes
        │   ├── home/                 # Home tab (/home, the first tab; Story 3.8): home-page/ (date title with the Notifications bell (6.7-T2), greeting, the upcoming
        │   │                         #   Visits that fit with "N of M", See all jobs; re-reads at midnight and on return to the foreground),
        │   │                         #   home-visit-card/ (day label incl. Overnight, window, purpose, customer · address, job name; `opened`),
        │   │                         #   fit-cards.ts (fitCards, FIT_CARDS), home.service.ts (HomeClient.getHome), home.routes.ts
        │   ├── jobs/                 # Jobs tab: jobs-page/ (the Jobs list, /jobs: tabs Active, Completed and Canceled, search, groups; tab and
        │   │                         #   search in the URL as `?tab=` and `?q=`), job-tabs/ (the tabs), job-row/ (a row, with the status chip on Completed and
        │   │                         #   Canceled), job-groups.ts (groupJobs, matchJobs, tabOf: pure, with the server's `today`), jobs.routes.ts;
        │   │                         #   job.service.ts (JobsClient: list, createJob, get, visits, cancel, moveToActive, updateJob as `update`, deleteJob as `delete`;
        │   │                         #   `addExpense`: ExpensesClient.addExpense, 6.1-T2; `updateExpense`, `deleteExpense`, 6.2-T2;
        │   │                         #   InvoicesClient.createInvoiceFromEstimate as `addInvoiceFromEstimate`, Add invoice again, 5.7/5.8-T2;
        │   │                         #   `visitsOn`: VisitsClient.listVisits, the Visits of the day before, that day and the next day);
        │   │                         #   job-form/ (JobForm: the New job sheet, opened by Add job in the bar over the live screen with no route, and Edit job with `job`
        │   │                         #   (no Customer or Visits part; `saved`, `reloadRequested`; the Job screen renders it):
        │   │                         #   `closed`, `navigated`, `requestClose()`; job-errors.ts maps a failed Save to fields, the Customer error or a
        │   │                         #   banner, and an edit failure to `conflict` or `reload`; job-form-validators.ts), job-delete-text.ts (the text of "Delete this job?"), customer-row/ (the Customer part), job-page/ (the Job screen, /jobs/:id, title "Job": "‹ Home" when opened from Home, else "‹ Jobs" to /jobs, **…** for an Active or Canceled Job, no bell; loading, error and not found states; "Loading the latest…" over the dimmed Job while a Reload reads it), job-card/ (its Job card; "Paid MM/DD/YYYY" under "Created" for a Completed Job) and job-customer-part/ (its Customer part), job-menu/ (the Job's … menu in a compact sheet: `editRequested`, `deleteRequested` (with `canBeDeleted`),
        │   │                         #   `cancelRequested`, `moveToActiveRequested`, `closed`; Edit job, Delete job, Cancel job and Move to Active with the confirm dialogs and the failure banners on job-page/), visits-part/ (Visits, at most 5, by date and
        │   │                         #   start time; `readOnly`, `opened` gives the index), visit-card/ (the Visit card: date and window in bold, the
        │   │                         #   Purpose, ›), visit-sheet/ (Add visit, Edit visit and view only; Date, Start time and End time are the shared date-field and time-field, BUG-014,
        │   │                         #   and Back closes an open picker first: `unsaved`, `locked`, `otherVisits` (the form's
        │   │                         #   unsaved Visits), `visitId` (left out of the loaded ones); `saved`, `deleted`, `closed`; the overlap warning
        │   │                         #   banner, which never blocks Save), visit-rules.ts (the Visit field rules, `isVisitOver` as the server's lock,
        │   │                         #   conversions, `visitWindow`, `firstOverlap` and `overlapWarning` for the overlap warning),
        │   │                         #   one-line-text.ts (one-line Job description and Purpose), visit-view.ts (VisitView, what the card and sheet show),
        │   │                         #   jobs.testing.ts (spec helpers); choose-customer/ (Choose customer,
        │   │                         #   a full-screen panel shown by the New job sheet: `chosen`, `closed`; New customer opens the shared form) and
        │   │                         #   choose-customer-row/ (name, email, phone, ›); estimate-part/ (the Job screen's Estimate part after
        │   │                         #   Visits: "No estimate yet." with Add estimate when `canAdd` (from canAddEstimate), "No estimate." with no button when `invoiced`, or the Estimate's row;
        │   │                         #   `add`, `opened`); invoice-part/ (the Invoice part after the Estimate part, always drawn: the row "Invoice I-0001", Created date, Total and status chip, ›,
        │   │                         #   or "No invoice yet." with Add invoice when `canAdd` (from canAddInvoice with the Estimate's status); `add`, `opened`; job-page/ answers `add`:
        │   │                         #   `invoices/new` for a Job with no Estimate (5.2-T2), else `from-estimate` once and the new Invoice's screen with "‹ Job" (5.7/5.8-T2));
        │   │                         #   expenses-part/ (the Expenses part after the Invoice part, in every status, 6.1-T2: grey "No expenses yet." with no card or a row per
        │   │                         #   expense (a button with ›, 6.2-T2) and the Total row under the list (not in it), then Add expense; with more than 3 expenses the 3 newest and "Show all N expenses" (6.3/6.4/6.5-T1: `expanded`, `toggled`; job-page/ keeps the state, folded for each Job and each opening), no Add expense at `MAX_EXPENSES` (20); `expenses`, `total`, `add`, `opened`, `focus()` (Add expense, else "Show all"), `focusRow(id)`), expense-sheet/ (Add expense over the Job
        │   │                         #   screen: Expense name and Amount, sends `JobService.addExpense` itself; with the `expense` input it is Edit expense (6.2-T2): saved values, no hints, Save sends `updateExpense`, **Delete** with "Delete this expense?" sends `deleteExpense`; `jobId`, `expense`, `saved`, `deleted`, `closed`, `reloadRequested`,
        │   │                         #   `requestClose()`; the page merges the answer: the row at the end, the Total in whole cents, `version` + 1; after an edit or delete likewise),
        │   │                         #   expense-rules.ts (the Expense name and Amount rules in the server's order, `addAmount`, `subtractAmount` in whole cents, `sameExpense`, `MAX_EXPENSES`),
        │   │                         #   expense-errors.ts (toExpenseError: network, conflict, gone, tooMany, fields or banner),
        │   │                         #   profit-part/ (the Profit part, the last one, 6.3/6.4/6.5-T1: takes `job`; the canceled or the no-Invoice hint as grey text with no card, or Invoice (before tax), Expenses, Profit or Loss and "Only you see the profit."),
        │   │                         #   job-profit.ts (jobProfit in whole cents and profitView, Canceled checked before the Invoice: pure, from `invoice.subtotal` and `expensesTotal`; the server never sends a profit),
        │   │                         #   job-page/job-page-expenses.testing.ts (JobScreen: the Job screen's fold and Profit specs)
        │   ├── estimates/            # Estimates of a Job (Story 4.1), at /jobs/:jobId/estimates: estimates.routes.ts loads the shared document form
        │   │                         #   (shared/documents/document-form-page/) as the new Estimate form at `new`, the edit form at `:id/edit` and the revise form
        │   │                         #   at `:id/revise` (route `data` key `REVISE_DATA_KEY`); estimate-form-page/ holds only the five Estimate form specs, which mount ESTIMATES_ROUTES;
        │   │                         #   estimate-page/ (the Estimate screen, `:id`: the status chip, the comment, the sheet, the footer;
        │   │                         #   Generate link, Copy link; while the Job has an Invoice (`hasInvoice`) a Pending or Rejected Estimate shows a lock and the grey line under the chip, with no Edit and no Revise, Story 5.4), estimate-footer/ (EstimateFooter, by status: the shared link footer for Pending,
        │   │                         #   Revise for Rejected unless `canRevise` is false, which opens `:id/revise`, nothing else), estimate.service.ts (get, delete, generateLink), estimate-views.ts (estimateEditUrlOf, estimateReviseUrlOf),
        │   │                         #   estimates.testing.ts (spec helpers: re-exports shared/documents/documents.testing.ts, EstimatesHost, and the Customer's page data);
        │   │                         #   the Customer's page of an Estimate link (4.7-T2): customer-estimate.routes.ts (`/e/:token`, public; tab title "Estimate E-0001 from {business}"),
        │   │                         #   customer-estimate-page/ (the sheet with call links, "You approved this estimate on …", "You rejected this estimate on …" or Reject and Approve (Approve: the confirm dialog
        │   │                         #   with the number and Total in its content slot; Reject: the shared reject sheet of customer-link/, with the page's `send`; the answer is shown from the `200` body), the "just updated" banner from a 60-second version check while visible (stopped while the banner is up and after 60 idle minutes), the expired, canceled and
        │   │                         #   couldn't-load cards, the robots noindex meta and no install tags while shown; all of these are the shared parts of
        │   │                         #   shared/documents/customer-link/, 5.9-T2), customer-estimate.service.ts
        │   │                         #   (PublicEstimatesClient: get, version, approve, reject; a call fails after CUSTOMER_REQUEST_TIMEOUT_MS, 15 s, re-exported from customer-link/)
        │   ├── estimates-and-invoices/  # Estimates & Invoices (/more/estimates-and-invoices, Stories 4.13 and 5.5): estimates-and-invoices-page/ (the tabs
        │   │                         #   Estimates and Invoices, one document-list-tab/ element for the open one, keyed on the tab (KIND_OF_TAB; created when shown;
        │   │                         #   the page keeps each tab's rows for LIST_FRESH_MS, 60 s, so a switch back within it shows them with no request, later
        │   │                         #   it reads again; a new visit, a failed read and a clock set back keep nothing); Add estimate (4.14: reads the Jobs, then opens the new
        │   │                         #   Estimate form or the no-Job message with its history entry, only when the open tab has not changed since the tap (any change,
        │   │                         #   also away and back, by a tap or by history) and it is Estimates; a failed read shows the danger banner, rendered by the page
        │   │                         #   above the list tab (outside the keyed list, so a switch keeps the same element), on both tabs, with Try again, which
        │   │                         #   repeats the Add that failed (`failedAdd`) and on the other tab only takes it away); one visually hidden `role="status"` region of the count in the page, never re-created,
        │   │                         #   filled from the open tab's `counterChange`; Add invoice (5.6: the same check with canAddInvoice, opens the new Invoice form at NEW_INVOICE_FROM_LIST_URL with "‹ Invoices"); the shell's header ("‹ More", no bell: a screen below a tab; opened with the router state `{ from: 'notifications' }` its back is "‹ More" to /more with `alwaysUrl`, 6.7-T2); the tab news (6.7-T2: reads `news` once when it opens and again each time the live updates hub connects (once more after the tab's list or `seen` call that was on its way); a live `NotificationCreated` gives its tab the dot, also the open tab, and drops that tab's kept rows, with no `seen` (live updates T2); sends `seen` each time a tab's list is read from the server and shows its rows (not while loading, not after a failed read, not for the kept rows) and takes that tab's dot away at once; a failed one shows nothing);
        │   │                         #   tab and search in the URL as `?tab=` (tabParamOf) and `?q=`, one search for both tabs), document-tabs/ (the tabs; `news` input: a red dot, `aria-hidden`, on a tab with news, named "Estimates, new" or "Invoices, new", 6.7-T2),
        │   │                         #   tab-news.service.ts (TabNewsService: EstimatesAndInvoicesClient `getEstimatesAndInvoicesNews` as `news` and `markEstimatesAndInvoicesTabSeen` as `markSeen`, 6.7-T2),
        │   │                         #   document-list-tab/ (one list for both tabs: `kind`, `load`, `text`, `search`, `returnUrl`; `typed`, `opened`, `counterChange`
        │   │                         #   (the counter's text, empty while loading and on error); search field, the visible counter
        │   │                         #   (`aria-hidden`, its row collapsed while empty), skeleton,
        │   │                         #   centred error (also for a read with no answer after LIST_READ_TIMEOUT_MS, 15 s, or one that ends empty), empty state,
        │   │                         #   groups by created day, no-match line),
        │   │                         #   document-card/ (one card for both: opens `/jobs/{jobId}/{kind.path}/{id}` with "‹ Estimates" or "‹ Invoices"),
        │   │                         #   document-kinds.ts (DocumentRow, DocumentKind: ESTIMATE_LIST and INVOICE_LIST, what differs between the tabs; KIND_OF_TAB,
        │   │                         #   LIST_FRESH_MS, LIST_READ_TIMEOUT_MS),
        │   │                         #   document-groups.ts (groupDocuments, searchDocuments: pure, generic), estimates-list.service.ts (EstimatesClient.listEstimates;
        │   │                         #   Add estimate reads the Jobs through shared/jobs/ JobListService), invoices-list.service.ts (InvoicesClient.listInvoices),
        │   │                         #   estimates-and-invoices.testing.ts and invoices.testing.ts (spec rows), estimates-and-invoices.routes.ts
        │   ├── invoices/             # Invoices of a Job (Story 5.1), at /jobs/:jobId/invoices: invoices.routes.ts (`new`: the shared document form
        │   │                         #   as the new Invoice form, title "New invoice", `data` fullScreen and kind 'invoice', 5.2-T2; `:id`), invoice-page/ (`:id`, the Invoice screen, 5.3-T2:
        │   │                         #   the status chip, the sheet as an Invoice, Paid in cash in the sheet's end slot (the confirm dialog "Paid in cash?", its own save banner with Try again, 5.10-T2), Generate link and Copy link
        │   │                         #   in the shared footer, Edit for a Pending Invoice; Rejected: the Customer's comment and Revise in the sticky bar, which opens `:id/revise` with the screen's return target (5.11-T2); Paid: "Paid" or "Paid in cash" under Total; "‹ Job" or another return target on its own row, from the Invoices tab "‹ Invoices" stacked with More active (documentBackOf)), `:id/edit` (the shared document form
        │   │                         #   as the Edit invoice form, `data` fullScreen and kind 'invoice', 5.7/5.8-T2), `:id/revise` (the same form as the Revise invoice form of a Rejected Invoice, `data` fullScreen, kind 'invoice' and `REVISE_DATA_KEY`, 5.11-T2), invoice.service.ts (get, generateLink, payInCash), invoice-page-answers.spec.ts (the Rejected and Paid screens and Paid in cash, 5.10-T2), invoice-form.spec.ts (the new Invoice form, mounting INVOICES_ROUTES), invoice-form-from-list.spec.ts (the new Invoice form from the Invoices list, 5.6, mounting PROVIDER_ROUTES), invoice-edit-form.spec.ts (the Edit invoice form and its Delete), invoice-revise-form.spec.ts (the Revise invoice form), invoices.testing.ts (InvoicesHost, header finders,
        │   │                         #   the Customer's page data publicInvoice and INVOICE_TOKEN);
        │   │                         #   the Customer's pages of an Invoice link (5.9-T2): customer-invoice.routes.ts (`/i/:token`, public: the layout with `''` and `pay`),
        │   │                         #   customer-invoice-layout/ (CustomerInvoiceLayout: provides CustomerInvoiceStore, no toast, the robots and install tags
        │   │                         #   while on /i/, reads again when the token changes), customer-invoice.store.ts (CustomerInvoiceStore: the Invoice both pages show, the
        │   │                         #   "just updated" mark, the one highest version seen (it outlives the Invoice page's version check); open (a new token reads again),
        │   │                         #   load, refresh, reload, a quiet read for Pay's outcomes, show, end, seen, markUpdated(sentVersion), and markPaymentShown /
        │   │                         #   takePaymentShown: the Invoice page, shown again after the Payment page showed a Pending Invoice, checks its version at once),
        │   │                         #   customer-invoice-navigation.ts (FROM_INVOICE_STATE and isFromInvoice, the state of Pay $X), customer-invoice-page/
        │   │                         #   (`''`: the sheet as an Invoice with call links, "Paid MM/DD/YYYY." or "You rejected this invoice on …", the banner from the version
        │   │                         #   check it provides, the three cards; Reject (the shared reject sheet; its `send` uses the outcomes of Pay, 5.10-T2) and Pay $X, which opens `pay` with the state `fromInvoice`
        │   │                         #   and is inactive while the banner is up or Refresh reads; tab title "Invoice I-0001 from {business}"), payment-page/ (`pay`: the
        │   │                         #   simulated Payment page, "Payment", the amount and the test notice, Cancel and Pay, "Couldn't pay." with Try again; only a Pending
        │   │                         #   Invoice that is not marked updated; every return (Cancel, Pay's outcomes, the redirect) by Location.back() when opened from the
        │   │                         #   Invoice page, else /i/{token} in place), customer-invoice-footer/ (the two-button sticky bar of both pages; `busy` and `inactive`),
        │   │                         #   customer-link-missing-page/ (`/i` with no token: "This link has expired."; `/i/{token}/anything` goes to `/i/{token}`),
        │   │                         #   customer-invoice.service.ts (PublicInvoicesClient: get, version, pay, reject, with the 15-second time limit)
        │   ├── customers/            # Customers tab (/customers): customers-page/ (the list, search, New customer, Archived (N) link),
        │   │                         #   archived-customers-page/ (/customers/archived, Restore), both use styles/_list-page.scss (search and row styles
        │   │                         #   of both lists), customer-page/ (the card, /customers/:id, archived banner with Restore; "‹ Archived" when opened from Archived customers, a return target, and "‹ Customers" once the Customer is active again: back to the Customers list two entries before, else the list in place of the card),
        │   │                         #   customers.routes.ts; the form, service and search are in shared/customers/
        │   ├── company-profile/      # P-21 (/more/company-profile): company-profile-page/, company-profile-form/, document-preview/,
        │   │                         #   service, draft service (kept on "‹ More"), validators, errors, logo-image.ts (shrinks the logo)
        │   ├── tax-and-time-zone/    # P-23 (/more/tax-and-time-zone): tax-and-time-zone-page/, service (+ draft), tax-rules.ts,
        │   │                         #   rate-input.ts, us-time-zones.ts (keep equal to the server's TimeZoneRules), errors, routes
        │   ├── my-items/             # My Items (/more/my-items): my-items-page/ (list, search, states, editing and deleting signals,
        │   │                         #   one history entry for Back while the form, ⋮ menu or delete dialog is open (shared/history/), Delete item: confirm dialog, failure banner with Try again),
        │   │                         #   item-menu/ (⋮ menu in a compact sheet), my-items.routes.ts; the form and service are in shared/items/
        │   ├── notifications/        # Notifications (/notifications, Story 6.7, 6.7-T2): notifications-page/ (the Notifications screen: "‹ <tab>" to the tab the bell was tapped on, from the router state, that tab marked in the bar, Home when there is none, no bell; `POST /api/notifications` from the constructor and on Try again, one call at a time, each calling NotificationDotService.clear() on success; with live updates (T2) a `NotificationCreated` or a connect while loaded sends one quiet call, in a hidden app when it is visible again (no skeleton, new cards on top, a failure ignored; events during a call ask for one follow-up); loading, empty (bell icon), centred error; "Today" read again at midnight (a timer of at most an hour); See all estimates & invoices in the sticky bar in every state, inactive (`aria-disabled`, no href, still focusable) while any call is on its way, `replaceUrl` with `{ from: 'notifications' }`),
        │   │                         #   notification-card/ (one plain-text card: the sentence with the number never broken, the Job, the quoted comment of a rejection on one line cut by CSS, the time; `notification`, `today`, `timeZone`),
        │   │                         #   notification-text.ts (notificationSentenceOf, notificationSentenceText, notificationTimeOf: pure; "Today, 9:14 AM", "Yesterday, 6:40 PM", "11/21/2026, 9:14 AM" in the Provider's zone against VISIT_NOW),
        │   │                         #   notifications.service.ts (NotificationsService.read: NotificationsClient.readNotifications), notifications.testing.ts (the cards of the layouts, cardText)
        │   └── more/                 # "More" screen (Work: Estimates & Invoices, My Items; Settings: Company profile, Tax & Time zone, Account):
        │                             #   more-page/ (MORE_SECTIONS: the Work and Settings cards, each row a blue icon, the name and ›),
        │                             #   more.routes.ts (lazy-loads company-profile/, estimates-and-invoices/, my-items/, tax-and-time-zone/ and account/)
        │
        ├── layout/provider-shell/    # Shell for the signed-in Provider: main-nav (tab bar, rail from 1024 px: link tabs and the Add job button),
        │                             #   screen-header (title, a worded back, Notifications bell: only on a tab screen (Home, Jobs, Customers, More), named "Notifications" or "Notifications, new" with a 10 px red dot from NotificationDotService (`aria-hidden`, no number), a tap opens /notifications with the tab in the router state; below a tab the back is the tab's own, "‹ More" or "‹ Customers" (BUG-019: no icon-only ←); ScreenHeaderService lets a screen give its title, one action, a `menu` "…", turn the bell off with `bell`, and its own worded `back` with a centred title (`wrapped`, measured: the back on its own row and the title centred under it whenever the whole back doesn't fit beside the centred title; always with `stacked`), and `run` to let the screen handle it; the Job screen uses the last three; `activeTab` makes main-nav mark another tab than the URL's: More for the Estimate or Invoice opened from Estimates & Invoices), provider-routes.ts (the `notifications` route, no tab, before `more`; tabs in the order Home 1, Jobs 2, Add job 3,
        │                             #   Customers 4, More 5; an entry with `data.action` is a button that opens a sheet through a lazy `loadSheet`),
        │                             #   provider-sheet.service.ts (the sheet open over the screen, one history entry) and sheet-host/ (draws it),
        │                             #   app-history.service.ts (the back through history; `backTo(url)`: back when the entry before is `url`, else `url` in its place, resolving whether it opened; provided as APP_HISTORY for features and the shared document form; ProviderShell also provides ScreenHeaderService as SCREEN_HEADER, NotificationDotService, the bell's dot, and RealtimeService, the live updates connection, so they die with Sign out), viewport.service.ts (1024 px signal); a route with
        │                             #   `data.fullScreen` (the document form: the new, edit and revise Estimate form, from a Job or from the Estimates list, and the new, edit and revise Invoice form) shows no tab bar and no rail; screen-header.testing.ts (spec helpers: headerBack, headerTitle, headerBell)
        │
        └── shared/
            ├── formatting/           # US formats: currency, date, time, phone; formatVisitDay (Today, Tomorrow, "Mon, Nov 23"; for the Home card and the day headings of the Estimates and Invoices tabs), formatWeekdayDate;
            │                         #   initials.ts (initialsOf, the business monogram); fold.ts (case and accents, and phoneDigits, shared by the searches); date.ts also gives dayNumberOf and
            │                         #   mondayWeekday for the weeks of the Jobs list (weeks start on Monday)
            ├── time/                 # visit-now.ts (VISIT_NOW: the Provider's date and time now; `provideVisitNow()` reads the zone from
            │                         #   CurrentUserService), used by Home, the Job screen and the Estimates and Invoices tabs
            ├── history/              # One browser history entry for what opens over a page (overlay-history.ts: `enter`, `leave`, `release`,
            │                         #   `onBack`, `onAway`, `exit` before a page leaves by its own navigation; used by My Items, the Job screen (its Visit and Edit job sheets),
            │                         #   the document form (the Item picker and Choose job), the Estimates tab's no-Job message and the provider shell's sheet), history-position.ts (the position key, and OVERLAY_REPLACED_KEY: the mark of a navigation that replaces a sheet's entry)
            │                         #   app-history.ts (APP_HISTORY: the shell's AppHistoryService as features and the document form see it, `backTo`, `back`); `release()` returns the replacing navigation's extras;
            │                         #   return-target.ts (the return target in router state: the document form opens Tax & Time zone with "‹ Estimate" or "‹ Invoice"; `originOf`: the target a screen was opened with, else "‹ Job"),
            │                         #   document-back.ts (`documentBackOf`: the Estimate and Invoice screens' back, stacked for any target but the Job, and `activeTab` 'more' from Estimates & Invoices), route-param.ts (`routeParam`: a route parameter of the route or one above it)
            ├── clipboard/            # clipboard.service.ts (ClipboardService.copy: the Clipboard API, `true` or `false`, never throws)
            ├── url-search/           # url-search.ts: injectUrlSearch(), a search text kept in the URL as `?q=` (typing filters at once, the URL
            │                         #   follows 300 ms later, `writePending`, `take`); used by the Customers and Jobs tabs and by Estimates & Invoices
            │                         #   (one `?q=` for its Estimates and Invoices tabs)
            ├── customers/            # Customer code shared by the Customers tab and Choose customer: customer-search.ts (matchCustomers,
            │                         #   searchCustomers rows, counter), customer.service.ts, customer-validators.ts, customer-errors.ts,
            │                         #   customer-messages.ts, customer-urls.ts (CUSTOMERS_URL, ARCHIVED_CUSTOMERS_URL, FROM_ARCHIVED, customerUrlOf: the URLs of both lists, the card and the form's "Open existing customer"), customer-form/ (New and Edit sheet, Archive customer; `savedToast`,
            │                         #   `chooseDuplicate` shows Choose {name}, `duplicateChosen`)
            ├── estimates/            # estimate-statuses.ts (ESTIMATE_STATUSES, estimateStatusLook: the four Estimate statuses with their word
            │                         #   and chip family, and "Status unavailable" for any other value, for the Job screen and the Estimate screens; no API), estimate-rules.ts
            │                         #   (canAddEstimate(status, hasEstimate, hasInvoice): an Active Job with no Estimate and no Invoice (Choose job and Add estimate pass the Jobs list item's `hasInvoice`, 5.6); the Job screen's
            │                         #   estimate-part takes canAdd from it, the new Estimate form uses it as its only gate, and Add estimate and
            │                         #   Choose job filter the Jobs list with it), estimate-urls.ts (ESTIMATES_LIST_URL, NEW_ESTIMATE_FROM_LIST_URL, INVOICES_LIST_URL, NEW_INVOICE_FROM_LIST_URL)
            ├── documents/            # The Estimate and Invoice form and its parts, shared by the Estimates and Invoices features (5.2-T2): document-form-page/
            │                         #   (DocumentFormPage, the one routed page in shared/: the new, edit and revise Estimate form, the new Estimate form from the Estimates list
            │                         #   (route `data.fromList`, Choose job), the new Invoice form from the Invoices list (5.6: route `data.fromList` with `kind` 'invoice', mode `invoiceFromList`; the mode's `choosesJob` is the one "no Job in the URL" test) and the new Invoice form (route `data` key `KIND_DATA_KEY` 'invoice', 5.2-T2: canAddInvoice its gate,
            │                         #   Save opens the Invoice in place of the form, invoice.estimate_exists and invoice.already_exists go back to the Job with a toast; and the Edit invoice form,
            │                         #   5.7/5.8-T2: a Pending Invoice, Delete "Delete this invoice?" with Keep invoice, invoice.not_pending back to the Invoice screen; and the Revise invoice form, 5.11-T2: a Rejected Invoice with the Customer's comment pinned, no Delete, Save always active, `POST …/revise`, invoice.not_revisable back to the Invoice screen); the modes
            │                         #   are one `Record<FormMode, ModeSpec>` (MODES); "‹ Job" on a new form (or the list it was opened from), "‹ Estimate" or "‹ Invoice" on an edit or revise form (BUG-030), through `HeaderBack.run`, Cancel and Save,
            │                         #   "Discard changes?", the save, conflict and refused banners, "Set up tax rate"), document-sheet/ (the printed form of the form, the Estimate
            │                         #   screen and the Customer's page; `kind` ('estimate' or 'invoice') for its words; `items` model; `callablePhones`; `emptyCustomerText`; two placeholder rows with no items;
            │                         #   an end slot `[appSheetEnd]` after the totals),
            │                         #   document-line/ (a Line item row: read-only, or editable with the − / + stepper and ✕; S amber and M blue on every row),
            │                         #   document-footer/ (the link footer of the Estimate and Invoice screens: Generate link, or "works until" and Copy link),
            │                         #   document-link-field/ (after a refused copy: the hint and the read-only box with the link, right after the sheet, as tall as the link),
            │                         #   link-time.ts (worksUntilOf: the link's last day in the Provider's time zone), document-totals/ (Subtotal, the tax line only when
            │                         #   there is tax, Total, "Approved on", "Paid" or "Paid in cash"), document-comment/ ("Dana asked:" and the quoted comment), document-money.ts (documentTotals: whole cents,
            │                         #   half-up as the server; formatRate), document-views.ts (DocumentKind, KIND_DATA_KEY with kindData and kindOf, DocumentLineItem and the row helpers, the form's texts, estimateUrlOf, invoiceUrlOf, REVISE_DATA_KEY),
            │                         #   document-draft.service.ts (DocumentDraftService: the form's Line items, and from the list the chosen Job, kept over the trip to Tax & Time zone, each draft
            │                         #   with its `kind` and its DRAFT_KEYS mark; provided by the shell), document-form.service.ts (the form's calls: create, get, update, revise and delete of
            │                         #   an Estimate, createInvoice, getInvoice, updateInvoice, reviseInvoice and deleteInvoice, the Job, the profile),
            │                         #   choose-job/ (Choose job, a sheet over the form: reads the Jobs on each opening, only those its `kind` (estimate by default, invoice, 5.6) allows by canAddEstimate or canAddInvoice, search), choose-job-card/,
            │                         #   job-choice.ts (JobChoice, jobsToChoose(items, kind), searchJobs, jobChoiceOf, jobChoiceFromJob: pure), documents.testing.ts (document fixtures for specs; the shell stand-ins
            │                         #   with the real header are EstimatesHost and InvoicesHost in the features' testing files),
            │                         #   customer-link/ (the parts of the Customer's Estimate and Invoice pages, 5.9-T2: CustomerVersionWatch (provided by a page: the 60-second
            │                         #   check while visible, on a return to the tab, one at a time, stopped while paused and after 60 idle minutes, `wake`, `check`; it
            │                         #   only reports, the page or store keeps the highest version seen; VERSION_CHECK_INTERVAL_MS, IDLE_STOP_MS; live updates T4: with the page's
            │                         #   `live` source ({ kind, token }) it also keeps the Customer hub's connection while a document shows, the tab is visible or hidden under 30 s
            │                         #   (LIVE_HIDDEN_STOP_MS) and the page is not idle (the idle count goes on while the banner is up); each `Watch` answer runs one check, `false` means no
            │                         #   connection again; `VersionChanged` null or above the one shown runs one check (one more after a check on its way); while the hub watches the timer
            │                         #   checks every 10 minutes, LIVE_CHECK_INTERVAL_MS, but every 60 s after a failed check (not 404 or 410) until one works; the Payment page has no watch, so no connection),
            │                         #   customer-live-connection.ts (CustomerLiveConnection, owned by the watch: `{apiBaseUrl}/hubs/customer?ngsw-bypass=true`, anonymous (no token factory;
            │                         #   the link's token only in `Watch`), the library loaded only when first wanted; `Watch` once per connection, after each start and reconnect; a failed
            │                         #   start or a closed connection waits for `nudge()`: the return to the tab or a tap after idle), customer-end-card/ (expired, canceled, couldn't load with Try again; `focus`),
            │                         #   customer-updated-banner/ ("This … was just updated." with Refresh), customer-answer-line/ (the green line with the check, or the amber one),
            │                         #   customer-page-head.ts (customerPageHead: robots noindex and no install tags while the caller lives), customer-request.ts (CUSTOMER_REQUEST_TIMEOUT_MS),
            │                         #   customer-reject-sheet/ (CustomerRejectSheet, 5.10-T2: the compact Reject sheet of both pages; it owns the sending cycle (trim, 1,000 characters,
            │                         #   one call at a time, Try again, the field error) and takes the page's request as `send(comment)` returning RejectSendResult `done | failed | invalid`;
            │                         #   `comment` model, `closeRequested`, `finished`; REJECT_COMMENT_MAX_LENGTH; reject-send-result.ts with RejectSendResult and RejectSend))
            ├── notifications/        # The bell's dot (Story 6.7, 6.7-T2): notification-dot.service.ts (NotificationDotService, provided by ProviderShell, not root: `hasNew`; reads GET /api/notifications/has-new on every NavigationEnd to another screen (not for a change of the query or fragment alone), when the app turns visible and every 60 s while visible, with no timer while hidden, through one switchMap; a failed read changes nothing; `clear()` turns the dot off and cancels a read in flight; the one call to the API in shared/ for it;
            │                         #   with live updates (T2): a `NotificationCreated` turns the dot on with no read, the 60 s timer runs only while not connected, each connect reads once),
            │                         #   notifications-origin.ts (NOTIFICATIONS_FROM_KEY, notificationsStateOf, notificationsTabOf: the tab the bell was tapped on, Home by default; FROM_NOTIFICATIONS_STATE and isFromNotifications: the state of the screen See all opens), notification-dot.testing.ts (answerHasNew: for specs that run the real shell on an HttpTestingController)
            ├── realtime/             # Live updates (Story 6.7, live updates T2, T3 and T4): realtime-contract.ts (PROVIDER_HUB_PATH, NOTIFICATION_CREATED_EVENT,
            │                         #   NotificationCreatedEvent, parseNotificationCreated; T3's DOCUMENT_CHANGED_EVENT, DOCUMENT_CHANGES, DocumentChangedEvent
            │                         #   ({ kind, documentId, jobId, change, version }), parseDocumentChanged; the Customer hub's CUSTOMER_HUB_PATH, WATCH_METHOD, VERSION_CHANGED_EVENT, CustomerDocumentKind,
            │                         #   parseWatchResult, parseVersionChanged: hand-written, kept equal to the server's RealtimeContract.cs), realtime-connection.ts
            │                         #   (REALTIME_CONNECTION, the pattern of WEB_LOCKS: the SignalR factory, the only file that imports the library, by a dynamic import(); WebSockets then
            │                         #   Long Polling, no cookies, JSON, reconnect delays 0, 2, 10, 30 s, no log; `accessTokenFactory` and `onUnauthorized` optional (none on the anonymous
            │                         #   Customer hub); `invoke` for a hub method), realtime.service.ts (RealtimeService, provided by ProviderShell:
            │                         #   `{apiBaseUrl}/hubs/provider?ngsw-bypass=true` while the app is visible, stopped 30 s after hidden, started again on return, on a
            │                         #   pageshow from the bfcache and, after a failed start or the delays gave up, on the next navigation to another screen; `notifications$`
            │                         #   (deduped, last 50 ids), `documentChanges$` (T3: deduped by kind, id, change and version, last 50; a `LinkGenerated` is never dropped), `documentChanges(kind, id)`, `jobChanges(jobId)`,
            │                         #   `connected`, `catchUp$` (each time the hub connects, the first too); a 401, seen by the wrapped HTTP client, gets one refresh; no library: nothing shown, the app polls),
            │                         #   live-refresh.ts (T3: `liveRefresh({ events, catchUp, held, counts, run })`, called in a screen's constructor: gathers LIVE_GATHER_MS (300 ms), waits while
            │                         #   `held()` (the screen's own request, an open sheet, menu or confirm, which is never closed), then skips by `counts` what the screen already shows (the
            │                         #   own-change rule: that version or above; a `counts` that throws skips that event only), then acts once; one action at a time with one follow-up, an action that never ends let go after LIVE_RUN_TIMEOUT_MS (15 s); used by the Estimate and Invoice screens (the
            │                         #   "just updated" banner with Refresh, "This estimate/invoice no longer exists."; only events of the document shown, and the Estimate screen also hears its Job's
            │                         #   Invoice `Created`/`Deleted` that change its lock), the Estimates & Invoices tabs (quiet re-reads, held while the app is hidden, so no `seen` clears a dot nobody saw) and the Jobs list (quiet re-reads,
            │                         #   held during its own read, an answer overtaken by Try again dropped), the Job screen (a quiet re-read once nothing is open) and the document form (#634 at once, or the amber banner over typed changes;
            │                         #   after a (re)connect over typed changes one quiet read that only decides the banner)),
            │                         #   realtime.testing.ts (FakeRealtime, the stand-in; `invokeAnswers` for the Customer hub's `Watch`; `realtimeStub()` with the document streams,
            │                         #   `documentChanged()`, `emitDocumentChanged()`); the Customer's page uses the factory through shared/documents/customer-link/
            ├── screen-header/        # screen-header.ts (SCREEN_HEADER, ScreenHeaderControl: the header calls of the shared document form; ProviderShell provides its
            │                         #   ScreenHeaderService as it, as it provides APP_HISTORY, so shared/ never imports the shell)
            ├── testing/              # dom.testing.ts (text, textOfIds, accessibleName: spec finders by visible text and accessible name)
            ├── invoices/             # invoice-statuses.ts (INVOICE_STATUSES, invoiceStatusLook: Pending, Rejected, Paid, Canceled with their word and chip family, and "Status unavailable" for any other value; no API), payment-methods.ts (paidLabelOf: "Paid" for Online, "Paid in cash" for Cash, "Paid" for any other or missing method; 5.10-T2),
            │                         #   invoice-rules.ts (canAddInvoice(status, hasEstimate, hasInvoice, estimateStatus?): an Active Job with no Invoice and no Estimate or an Approved one
            │                         #   (5.7/5.8-T2); the Job screen's invoice-part takes canAdd from it; the new Invoice form uses it with no Estimate status as its only gate)
            ├── jobs/                 # Job code shared by every screen that shows a Job: job-url.ts (jobUrlOf), job-messages.ts (JOB_NOT_FOUND_MESSAGE, "This job no longer exists.": the Job screen's text, also the document form's failed load when its way back to a deleted Job does not happen), job-statuses.ts (JOB_STATUSES, jobStatusLook:
            │                         #   the three statuses with their word and chip family, in one place, and "Status unavailable" for any other value); job-list.service.ts (JobListService.list:
            │                         #   GET /api/jobs, the one read of the Jobs list shared by Add estimate and Add invoice on the Estimates & Invoices tabs and Choose job); jobs.testing.ts (jobListItem, jobListVisit for specs)
            ├── items/                # Catalog item code shared by My Items and the Item picker: item-search.ts,
            │                         #   item-row/ (the shared item row: badge, name, price, Tax status chip, end slot;
            │                         #   `selected` makes it a checkbox) and item-row-data.ts (what the row shows), catalog-item.ts
            │                         #   (re-exports the generated item types, NewCatalogItem), catalog-item.service.ts (CatalogItemsClient),
            │                         #   item-validators.ts, item-errors.ts, item-form/ (Add new item and Edit item sheet; `saveChoice`
            │                         #   shows Save to My Items on its card, `entered` returns an unsaved item), item-picker/ (the Item picker sheet
            │                         #   "Choose items": the caller passes the items and `roomLeft` in, `done` returns them; `requestClose()` for browser Back; Add new item shows the form in its place)
            ├── validation/           # Validation rules shared by several features: password-rules.ts (D2 rules, hint, messages),
            │                         #   validation-messages.ts (errorMessages: the words of each form error), contact-rules.ts (email,
            │                         #   phone and address rules: isValidEmail, normalizePhone, cleanAddress, phonesToSend), address-rules.ts
            │                         #   (ADDRESS_PATTERN and the 250-character limit of a Customer or Job Address)
            └── ui/                   # Reusable components: back-header (worded back link or button, title under it), banner (+ outlet; `announce` null leaves the role to a live region around it), checkbox (native box with label and hint, 48 px row; `card` puts it on a light blue card), confirm-dialog (keepLabel; optional `text`, a title only without it; an optional content slot between the sentence and the buttons (the Approve dialog's number and Total), both described to a screen reader; `closable`: one main button and ✕ "Close", the focus on the main button; actionVariant "danger" puts Keep
                                      #   first), date-field (BUG-014: a Signal Forms control, `yyyy-MM-dd`; shows MM/DD/YYYY and opens "Select date" with Cally's calendar:
                                      #   US week, days of the months around, weekends red, `minDate`, the Provider's `today`; OK writes; date-field.testing.ts: pickDate, forceDate),
                                      #   dialog-focus (DialogFocus: the inert background, also for an element added while open, the Tab wrap through shadow roots and the focus given back;
                                      #   shared by confirm-dialog and picker-dialog), field-error, form-footer (Cancel / Save of a form sheet, `canSave`, stacked at large text, the close rules and
                                      #   the "Discard changes?" confirm dialog; form-footer.testing.ts finds the dialog in specs), icon (incl. ban, calendar, check, chevron-down, chevron-up, clock, copy, file-text, id-card, link, percent, timer, user), search-field (the search of every list and the Item picker: the label or a hidden one, the magnifier,
                                      #   Clear search (a plain cross while there is text); `value` in, `typed` out, `focus()`, `isField()`), money-field (Unit price,
                                      #   number | null; text rules in money-text-rules.ts), password-field, phone-list, picker-dialog (the frame of the date and time dialogs: title, scrim, Cancel and OK, focus kept
                                      #   inside and the rest inert through dialog-focus, `returnFocus`; picker-dialog.testing.ts), screen-state (loading, empty, error, content; `errorLook` "centered" shows load-error/ in place of the banner; keeps the focus when the error replaces the focused content), load-error (bold title, grey line, outlined Try again), no-match (the one line of a search with no match: `text`, an optional `hint`, `headingLevel` 2 or 3, a slot for an action such as Add 'Lin' as a new customer; no icon; a screen with its own look sets `--no-match-title-*`), sheet (opt-in compact mode:
                                      #   content height, swipe down, no grab handle; the item menu uses it; `titleAtStart` left-aligns the compact title, the Reject sheet uses it),
                                      #   skeleton, spinner, status-chip (a word in one of the five DESIGN.md families, class
                                      #   `chip-<family>`; the Job card uses it; `UNKNOWN_STATUS_LOOK`: the neutral "Status unavailable" the three status registries return for a status the client does not know), sticky-action-bar, time-field (BUG-014: a Signal Forms control, `HH:mm`; shows "6:13 PM" or "Choose time" and opens "Select time"
                                      #   with Hour, Minute and AM or PM wheels (wheel.ts: looping, scroll snap, the look follows the scroll; time-wheel.ts: the pure
                                      #   parts); an empty End opens an hour after `after`; time-field.testing.ts: pickTime, forceTime), toast (white card; a green check unless
                                      #   `show(message, { icon: false })`, for failures and notices)
```

## Feature-Based Architecture

The app is organized by feature, not by file type. Everything for one screen or flow lives in one folder under `features/`.

- **A feature is self-contained.** It has its own lazily loaded routes (`<feature>.routes.ts`, plugged in from `app.routes.ts` or `provider-routes.ts` with `loadChildren`), its page components, its service, and its validators and error mapping.
- **Features don't import from each other.** When two features need the same code, move it to the nearest shared level. Code shared by one feature group goes in `features/<group>/shared/` (for example `features/auth/shared/`), and code shared by the whole app goes in `shared/`.
- **Test code may use another feature's test helpers.** A `*.spec.ts` or `*.testing.ts` file may import another feature's `*.testing.ts` helpers (fixtures, stub screens, text helpers). Production code may not.
- **Dependencies point one way:** `features/` → `shared/`, `auth/`, `api/`, `config/`. `shared/` never imports from `features/`. Only `app.routes.ts` and `layout/provider-shell/provider-routes.ts` reference a feature, and only through a lazy `loadChildren` import (or, in `provider-routes.ts`, the lazy `loadSheet` import of a sheet opened by a navigation button; the shell knows that sheet only through the `ProviderSheet` contract).
- **`shared/` holds generic code with no business logic.** `shared/ui/` has presentational components that work through inputs and outputs, and `shared/formatting/` has pure functions. There are eight exceptions: `shared/validation/` (pure rules several features must apply the same way, such as the D2 password rules, which mirror a server policy, and `contact-rules.ts`, the email, phone and address rules every contact form applies the same way), `shared/items/`, `shared/customers/`, `shared/jobs/`, `shared/estimates/`, `shared/invoices/`, `shared/documents/` and `shared/notifications/`. `shared/items/` is the catalog item code shared by My Items and the Item picker (and through the picker by Estimates and Invoices): the search and sort order, the item row, the item types (`catalog-item.ts`), `CatalogItemService`, the item validators and errors, the Add and Edit item form and the picker. `shared/customers/` is the Customer code shared by the Customers tab and Choose customer (from the New Job form): the search, `CustomerService`, the Customer validators, errors and messages, and the New and Edit Customer form. `shared/jobs/` is the Job status registry (the words and chip families of Active,
  Completed and Canceled), so the Job screen, the Jobs list and Home show a status the same way, and `JobListService`, the one read of the Jobs list (`GET /api/jobs`) that Add estimate and Choose job share; a status it does not know gets the neutral "Status unavailable" (`UNKNOWN_STATUS_LOOK`, never an error). `shared/estimates/` is the same registry for the four Estimate statuses (Draft, Approved, Not approved, Canceled, shown as Pending, Approved, Rejected, Canceled), shown by the Job screen's Estimate part and the Estimate screens, and `canAddEstimate`, the one rule for when a Job takes a new Estimate; a status it does not know gets "Status unavailable" too; it calls no API. `shared/invoices/` is the same registry for the four Invoice statuses (Pending, Rejected, Paid, Canceled), with "Status unavailable" for any other value, and `canAddInvoice`, the one rule for when a Job takes a new Invoice from the Job screen; it calls no API. `shared/documents/` is the Estimate and Invoice form shared by the Estimates and Invoices features, and the only business folder that also holds a routed page (`DocumentFormPage`, loaded by `estimates.routes.ts`, `invoices.routes.ts` and `provider-routes.ts`), with its parts, its draft service, its `DocumentFormService` and Choose job; it still imports nothing from `features/`. `shared/notifications/` is `NotificationDotService`, the bell's red dot, which the screen header (in `layout/`) and the Notifications screen share (the shell provides it, not root), and `notifications-origin.ts`, the router state that tells the Notifications screen and Estimates & Invoices where they were opened from; it reads `has-new` through the generated client. These are the only places in `shared/` that call the REST API, through their services and the generated client; `shared/ui/` never does. `shared/realtime/` is the one other place in `shared/` that talks to the server, over SignalR, and holds no business rules: it is the live updates connection to the Provider hub (SignalR, not the generated client), whose events only tell the bell, the Estimates & Invoices tabs, the Notifications screen and (T3) the Estimate and Invoice screens, the Jobs list, the Job screen and the document form to read again; the shell provides its `RealtimeService`, as it does `NotificationDotService`. Its factory and contract also serve the Customer's page (live updates T4): `shared/documents/customer-link/` connects to the anonymous Customer hub through them, and a `VersionChanged` only runs the page's existing version check.
- **App-wide services are singletons** (`@Injectable({ providedIn: 'root' })`). Examples are `auth/` (session, guards, interceptor) and `api/` (generated clients, error messages).
- **Only page components and services talk to the API.** They call the generated clients in `api/generated/`, never `HttpClient` directly. Components in `shared/ui/` never call it.
- **A new feature has this layout:**
  ```
  features/<feature>/
  ├── <feature>-page/              # <feature>-page.ts, .html, .scss, .spec.ts
  ├── <feature>.routes.ts          # export const <FEATURE>_ROUTES: Routes
  ├── <feature>.service.ts         # API calls and state (signals) for the feature
  ├── <feature>-validators.ts      # optional: form schema and validation messages
  ├── <feature>-errors.ts          # optional: maps API error codes to fields and messages
  └── etc.
  ```

## Naming

- **Files and folders:** kebab-case, with the type as a suffix after a dot or a dash. Examples: `sign-in.service.ts`, `sign-in.routes.ts`, `auth.guard.ts`, `auth.interceptor.ts`, `sign-in-validators.ts`. A component file has no `.component` suffix (`sign-in-page.ts`). A component's template, styles and test share its name (`.html`, `.scss`, `.spec.ts`).
- **Classes:** PascalCase. A component class has no `Component` suffix: a routed screen ends with `Page` (`SignInPage`), and other components are named for what they are (`Banner`, `FieldError`, `MainNav`, `ProviderShell`). A service class ends with `Service` (`SignInService`).
- **Selectors:** `app-` followed by the file name in kebab-case (`app-sign-in-page`, `app-field-error`). ESLint enforces the prefix.
- **Functional guards, interceptors and resolvers:** camelCase with the type as a suffix (`authGuard`, `guestGuard`, `authInterceptor`).
- **Constants:** UPPER_SNAKE_CASE (`SIGN_IN_ROUTE`, `PASSWORD_MIN_LENGTH`). A feature's routes are `<FEATURE>_ROUTES` (`SIGN_IN_ROUTES`). Durations carry the unit in the name (`SIGN_OUT_TIMEOUT_MS`).
- **Injection tokens:** UPPER_SNAKE_CASE, with the description set to the same name (`API_BASE_URL`, `WEB_LOCKS`).
- **Functions and variables:** camelCase. Form schemas end with `Schema` (`signInSchema`).
- **Types and interfaces:** PascalCase with no `I` prefix (`RuntimeConfig`, `SignInResult`). A result type is a union with a `kind` field.
- **Signals:** named for the value they hold, with no `$` or `Signal` suffix (`submitting`, `signingOut`). Keep a writable signal `private` and expose it read-only with `.asReadonly()`. RxJS observables, when used, end with `$`.
- **Routes in URLs:** kebab-case (`/sign-in`, `/verify-email`).
- **Generated code** (`api/generated/`) keeps NSwag's names (`AuthClient`, `ApiProblemDetailsCode`). Never rename it by hand.


## Patterns


## Preferences

- **Use signal forms instead of Reactive Forms or template-driven forms.**
- **Use signals for state instead of `BehaviorSubject` or plain mutable fields.** Use `effect` only for side effects that leave Angular, such as storage or the DOM, never to copy one signal into another.
- **Use the signal APIs `input()`, `output()`, `model()` and `viewChild()` instead of the `@Input`, `@Output` and `@ViewChild` decorators.** Use the `host` metadata instead of `@HostBinding` and `@HostListener`.
- **Use the built-in control flow (`@if`, `@for` with `track`, `@switch`) instead of `*ngIf`, `*ngFor` and `ngSwitch`.**
- **Use standalone components with `ChangeDetectionStrategy.OnPush`** (ESLint enforces it) **instead of NgModules.**
- **Turn a one-time HTTP call into a promise with `firstValueFrom` and use `async`/`await`, instead of `subscribe()`.** Keep RxJS for real streams.
- **Lazy-load routes with `loadChildren` and `loadComponent` instead of eager imports.** Use functional guards and interceptors (`CanMatchFn`, `HttpInterceptorFn`) instead of class-based ones.
- **Call the API through the generated NSwag clients instead of `HttpClient`.** Show errors with `errorToMessage()` and `ERROR_MESSAGES` instead of writing message text in a component.
- **Use the helpers in `shared/formatting/` for dates, times and currency instead of Angular pipes or `toLocale*` calls.**
- **Use the design tokens (`var(--…)` from `styles/_tokens.scss`) and `rem()` instead of raw hex or px values.**
- **Show a search with no match with `<app-no-match>` (`shared/ui/no-match/`), never with your own `.no-match` markup or a `ScreenState` empty state.** Put it in the content template (`@else` or `@empty`) and keep the state `empty` for "nothing yet". The text is one line with the searched words in straight quotes; `hint` only says why some items are not in the list; `headingLevel` is 3 in a sheet.


## Validation


## Styling


## Testing


## Commands

Run from `src/client` unless a `cd` is shown.

**Setup**

```sh
nvm use                              # Node 24 from .nvmrc
npm ci                               # clean install from package-lock.json
```

**Run**

```sh
npm start                            # dev server http://localhost:4200, calls the API at http://localhost:5000
```

The API must be running, either `docker compose up -d api` from the repo root or `dotnet run` in `src/server`. In Development the API allows CORS from `http://localhost:4200`.

**Build**

```sh
npm run build                        # production build to dist/
npm run watch                        # development build, rebuilds on change
```

**Lint and format**

```sh
npm run lint                         # ESLint: TypeScript and templates, accessibility rules
npm run lint:fix
npm run format:check                 # Prettier check, as in CI
npm run format                       # Prettier fix
```

**Test**

```sh
npm test                                                          # Vitest, single run
npm run test:watch                                                # watch mode
npx ng test --watch=false --include src/app/features/auth/sign-in # one folder or file
npx ng test --watch=false --filter "SignInPage"                   # by suite or test name (regex)
npx ng test --watch=false --coverage                              # coverage report
```

**API client**

```sh
npm run api:generate                       # regenerate src/app/api/generated (NSwag, then scripts/generate-api-limits.mjs) from ../server/ServiceProvider.Api/openapi.json (needs .NET 10)
git diff --exit-code -- src/app/api/generated   # a diff means it must be committed, as in CI
```

Build the server first, because the build rewrites `openapi.json`.

**Check everything** (run before a PR)

```sh
npm run check                        # format check, lint, tests, build
```

**Scan**

```sh
npm audit --audit-level=high         # known vulnerabilities, as in CI
npm outdated                         # newer versions available
npx ng update                        # Angular update suggestions
```

**Docker images** (from the repo root)

```sh
docker build --target dev --tag web-dev src/client
docker build --target web --tag web-local src/client
docker run --rm -p 8081:8080 -e API_URL=https://api.example.com web-local   # http://localhost:8081, /config.json shows API_URL
docker compose up --build --renew-anon-volumes web                          # after package.json changes (refreshes node_modules)
```
