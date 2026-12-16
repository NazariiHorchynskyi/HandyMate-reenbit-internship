# Design Note: 5.5-T2. Estimates & Invoices screen: the Invoices tab
**Task:** [5.5-T2 Estimates & Invoices screen: the Invoices tab](https://github.com/Reenbit/camp-2026-mmartsinko/issues/484) (Story 5.5: "Invoices list in Estimates & Invoices")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-10

## 1. What this touches
The Invoices tab of Estimates & Invoices (`/more/estimates-and-invoices?tab=invoices`) replaces the placeholder "No invoices yet." with the real list: the search, the counter, the Invoices grouped by the created day, the cards, and **Add invoice** pinned at the bottom. It is the same screen as the Estimates tab (4.13-T2) for the other document, so both tabs become one generic list tab and one generic card. **Client only:** `GET /api/invoices` and `InvoicesClient.listInvoices` are already on `feature/5.5-invoices-list` (5.5-T1), the base of this task's branches, so `npm run api:generate` should change nothing. The work has three steps, as 4.13-T2: **(A)** this note and the layouts, **(B)** stubs and failing tests, **(C)** the build.

- **Layouts:** 7 PNGs at 360 px in `layouts/invoices-list/`, drawn from the Estimates tab artboards (`docs/design/epic4/story13/estimates-tab/project/`) into `docs/design/epic5/story5/invoices-tab/project/`, with the header as built now (‹, the title and the bell on one row, 4.14-T1).
- **`features/estimates-and-invoices/`:**
  - `document-kinds.ts` (new): what differs between the two lists, in one config per kind, `ESTIMATE_LIST` and `INVOICE_LIST`. This covers the route segment, the return label, the search label, the counter's noun, the empty and no-match texts, and the status look;
  - `document-list-tab/` (new): one tab for both lists, with the search field, the counter, the loading, error and empty states, the groups and the cards. The Estimates tab's markup and styles move here from the page;
  - `document-card/` (new): one card for both lists. It replaces `estimate-card/`, which is removed;
  - `estimate-groups.ts` becomes `document-groups.ts`: one grouping function and one search function for both lists (the issue asks for this);
  - `invoices-list.service.ts` (new) over `InvoicesClient.listInvoices`, and `invoices.testing.ts` with the layouts' made-up rows;
  - the page: it shows a `DocumentListTab` for the open tab and keeps what only it does: the tabs, `?tab=` and `?q=`, the Add estimate flow (its banner, the no-Job dialog) and **Add invoice**.
- **The Invoice screen** (`features/invoices/invoice-page`, still the 5.1-T2 stub until 5.3-T2 #481): opened from the list it shows "‹ Invoices" on its own row and the tab bar marks **More**, as the Estimate screen does from the list. This rule becomes one shared helper used by both screens.

**Not in scope:** Add invoice with Choose job (5.6: a "Coming soon" toast here), the Invoice screen itself (5.3-T2), copying an Invoice (out of the MVP).

## 2. Data flow
1. More → **Estimates & Invoices**, then the **Invoices** tab: the URL gets `?tab=invoices` (replacing the entry, as built). The page shows `DocumentListTab` with `INVOICE_LIST` and a `load` function that the page passes in (`invoicesList.list()`).
2. The tab calls `load` when it is created: on each visit, and on each switch to the tab. **Try again** calls it again. The answer is `items`, newest first. Each item has `id`, `number`, `status` (Pending, Rejected, Paid or Canceled), `createdOn` (`yyyy-MM-dd` in the Provider's zone), `total`, `jobId`, `jobTitle`, `customerName` and `address` (null when there is none). An Estimate row has the same fields, so the tab works on one `DocumentRow` type.
3. In the browser, with nothing sent to the server: `searchDocuments(items, text)` keeps the rows whose Job title and Customer's name, taken together, contain every word typed, in any order and ignoring case and accents. The number is not searched. Then `groupDocuments(found, today)` makes the groups "Today", "Yesterday" and "Wed, Nov 25", newest first, where `today` is `VISIT_NOW().date`.
4. The counter uses the kind's noun: "3 invoices" or "1 invoice", and "1 invoice found" or "0 invoices found" during a search; it never shows a total. A search with no match shows the shared `NoMatch` line "No invoices found for 'gazebo'.". When there are no Invoices at all, the empty state shows "No invoices yet." and "Tap Add invoice to create one.".
5. The search text stays in the URL as `?q=`, owned by the page for both tabs. The tab gets `text` and `search` as inputs and sends `typed` back. Back from an Invoice restores the list as it was.
6. A tap on a `DocumentCard` opens `/jobs/{jobId}/{kind.path}/{id}`, which for an Invoice is `/jobs/{jobId}/invoices/{id}`. The return target is `{ label: kind.returnLabel, url: <the list's URL> }`, here "Invoices" with `?tab=invoices` and `?q=`. The Invoice screen shows "‹ Invoices" (stacked) and marks More active; "‹ Invoices" returns to this tab with its search.
7. **Add invoice** (pinned by the page in every state, including loading, error and empty): the toast "Coming soon" until 5.6. **Add estimate** works as built; its banner is projected into the tab above the search.

## 3. Alternatives

### Where the Invoices tab's code lives

#### Option A: A new `InvoicesTab` component; the page keeps the search field and `?q=`
- **Pros:**
  - the Estimates tab is not touched.
- **Cons:**
  - the two tabs are built differently, and the list markup and styles exist twice.

#### Option B: Everything in the page, with a second read and its own computeds
- **Pros:**
  - one place, no new component.
- **Cons:**
  - every computed and state is doubled in a page that is already about 300 lines long.

#### Option C: One generic `DocumentListTab` used by both tabs
- **Pros:**
  - one list for both documents: a fix or a change of the look applies to both tabs;
  - the page keeps only what differs (the tabs, the URL, the Add buttons and Add estimate's flow).
- **Cons:**
  - the Estimates tab is moved, so its behaviour must be kept exactly. The page spec checks it through the DOM, so its tests stay; only the card selector of two helpers changes (see the card);
  - the tab is created on each switch, so returning to Estimates reads the Estimates again (today they are read once per visit).

### How grouping and search are shared

#### Option A: Generic `groupDocuments<T>` and `searchDocuments<T>` in `document-groups.ts`; the group has `items`
- **Pros:**
  - one implementation, typed to any row that has `createdOn`, `jobTitle` and `customerName`;
  - the issue asks for "shared functions, not copies".
- **Cons:**
  - `estimate-groups.spec.ts` is renamed, and its `group.estimates` becomes `group.items` (a rename only; the cases stay the same).

#### Option B: Keep `groupEstimates` and `searchEstimates`, and add `groupInvoices` and `searchInvoices` as wrappers
- **Pros:**
  - the existing spec stays as it is.
- **Cons:**
  - four names for two functions, and the wrappers must map `items` to `estimates` or `invoices`.

### The card

#### Option A: `InvoiceCard` with its own template; the styles move to a shared partial
- **Pros:**
  - the estimate card and its spec do not change.
- **Cons:**
  - two components and two templates of the same shape.

#### Option B: One generic `DocumentCard`
- **Pros:**
  - one template and one set of styles; it fits the generic tab, which renders one card type;
  - what differs (the route segment, the return label, the status look) comes from the kind's config, so the tab passes only `document`, `kind` and `returnUrl`.
- **Cons:**
  - `estimate-card/` is removed. Its spec becomes `document-card.spec.ts` with the same Estimate cases plus the Invoice ones, and the two helpers of the page spec select `app-document-card` instead of `app-estimate-card`.

### The Invoice screen opened from the list ("‹ Invoices", More active)

#### Option A: A shared pure helper `documentBackOf(origin, jobUrl)`, used by the Estimate screen and the Invoice screen
- **Pros:**
  - the rule "a return target other than the Job stacks the back; a return target under `/more/estimates-and-invoices` marks More" is in one place;
  - 5.3-T2 keeps one call when it replaces the stub.
- **Cons:**
  - it touches the Estimate screen, with a refactor that changes no behaviour (its specs stay unchanged).

#### Option B: Copy the four lines into the Invoice stub
- **Pros:**
  - the smallest change.
- **Cons:**
  - the same rule exists twice, and 5.3-T2 may drop it when it rewrites the stub.

## 4. Chosen approach and why
1. **Tab code: Option C, one generic `DocumentListTab` (the developer's choice, 10 Dec).**  
   **Reason:** the two tabs are the same list for two documents, so they should share one component and stay alike. The tab takes:
   - **inputs:** `kind` (`DocumentKind`), `load` (`() => Observable<readonly DocumentRow[]>`), `text`, `search` and `returnUrl`;
   - **outputs:** `typed` and `opened`;

   The tab reads through `load` with a plain subscription, not `rxResource`, for the same stability reason as the page today. The page keeps `?tab=`, `?q=`, `returnUrl` (with `?tab=invoices` on the Invoices tab), the Add estimate flow and the pinned Add button of the open tab.

2. **Grouping and search: Option A, `groupDocuments` and `searchDocuments`.**  
   **Reason:** one implementation for both lists, as the issue asks. Renaming the spec is mechanical, and every case of 4.13-T2 is kept.

3. **Card: Option B, one generic `DocumentCard` (the developer's choice, 10 Dec).**  
   **Reason:** the generic tab needs one card. It takes `document` (`DocumentRow`), `kind` and `returnUrl`, and emits `opened`. Its parts are the Job title in bold (it wraps), the total at the top right, the Customer, the address (hidden when null), "I-0003 · 11/30/2026", the shared status chip from `kind.statusLook` (`estimateStatusLook` or `invoiceStatusLook`) and ›. At 200% text the total moves under the title, as now.

4. **Invoice screen: Option A, the shared `documentBackOf`.**  
   **Reason:** one rule for both documents, and 5.3-T2 keeps it with one call.

9. **Decisions after the review (the developer, 10 Dec):**
   - **The search stays when the tab changes:** one `?q=` for both tabs, in the field and in the URL (this answers the question to the BA).
   - **The Jobs banner shows on both tabs:** "Couldn't load your jobs." comes from the jobs check of Add, so it shows above the search of whichever tab is open, and stays across a switch. The page renders it above the list tab, outside it, so a switch neither rebuilds it nor announces its alert again. Its **Try again** checks the jobs again; on Invoices a check that works only removes the banner.
   - **A switch stops Add estimate:** when the open tab changes in any way while Add estimate checks the jobs (a tap on a tab, or Back or Forward, also away and back to Estimates), neither the form nor the no-Job message opens. The page counts the tab changes; Add estimate goes on only when the count is the one it started with.
   - **One list tab element:** each kind is linked to its tab (`KIND_OF_TAB`), and `tabParamOf` is the one rule for `?tab=`.
   - **One status region for the counter:** the page holds one visually hidden `role="status"` element that a switch never rebuilds; the open tab passes it its counter text (empty while loading and on error), so a screen reader hears the count also when kept rows show at once. The visible counter stays under the search, hidden from screen readers, and takes no space while empty.
   - **Reads on a tab switch are limited:** the page keeps each tab's last rows for the visit; a switch back reads again only when they are older than 60 seconds (`LIST_FRESH_MS`), or when the device clock has moved back since they were read. A new visit and Try again always read.
   - **One read timeout for both tabs:** a list read that has not answered after 15 seconds (`LIST_READ_TIMEOUT_MS`, as the Customer link's timeout) shows "Couldn't load." with **Try again**; so does a read that ends with no answer.
   - **Tests may import another feature's `*.testing.ts` helpers** (a new rule in `.claude/rules/client.md`); production code may not.

## 5. Risks and impact
1. **The Estimates tab is moved (Option C):** its markup, styles and states go into `DocumentListTab`, and its card into `DocumentCard`. The page spec checks the Estimates tab through the DOM, so a move that changes behaviour fails it. Check the Estimates tab at 360 px and 200% text against `layouts/estimates-list/` after the build.
2. **Reads after a switch:** the tab is created when shown, but the page keeps each tab's rows for 60 seconds (`LIST_FRESH_MS`), so switching back within that time shows them at once with no request; after it, the tab reads again (decision of 10 Dec). During a visit, a change made elsewhere (an Invoice paid from its link) shows after at most 60 seconds and a switch, or on the next visit.
3. **The Jobs banner:** it lives in the page (the Add flow) and the page renders it directly above the list tab, outside it, so it shows above the search on both tabs and a switch does not rebuild it. Its focus and scrolling (`afterNextRender`) must still find it; the page spec's banner tests cover this.
4. **5.3-T2 is not merged:** until it is, a card opens the stub (only the header "‹ Invoices" and "Invoice"). Whichever task merges second rebases onto the other: the stub becomes the real page, and the page keeps the one `documentBackOf` call. Its spec for "‹ Invoices" must stay green.
5. **One `?q=` for both tabs:** a search typed on Estimates stays when the Provider switches to Invoices, as the tabs work today (Jobs works the same way). The field's label changes with the tab. See the question in section 7.
6. **Dates:** `createdOn` is the Provider's day from the server, and `today` comes from the Provider's zone. Until `GET /api/me` answers, the browser's zone is used, so "Today" can be off by one around midnight for a moment (as on the Estimates tab).
7. **Personal data:** names and addresses are only shown, never logged; the list is the signed-in Provider's only (the isolation of 5.5-T1).
8. **Large text:** the tabs stack and the card's total wraps under the title (the 3.7 and 4.13-T2 rules); a long word in the Job title breaks inside it, as now.
9. **PR size (limit 1,000 lines):** moving the Estimates tab and card adds lines that change no behaviour. Step C may come close to the limit. If it goes over, the move (Estimates tab and card into the generic components, no Invoices yet) becomes its own commit, so it can be reviewed apart from the new tab.

## 6. Technologies
- Angular – 22, TypeScript – 6, RxJS – 7, SCSS.
- Vitest (client tests).
- NSwag – 14 (the client of 5.5-T1, already generated).
- Google Chrome headless for the PNGs.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** at 200% text the title "Estimates & Invoices" breaks inside its words between ‹ and the bell (`invoices_large_text_360`, and the Estimates tab today). Is that acceptable for now, or should the shared header get a large-text fix first?

## 8. Estimate
3 Hours.

- layouts (7 artboards and PNGs) – 0.5 h;
- stubs and failing tests (the renamed specs and the new ones) – 0.75 h;
- build (the generic tab and card with the Estimates tab moved into them, the shared functions, the helper, the page) – 1 h;
- checks, a manual check of both tabs at 360 px and 200% text, and reviews – 0.75 h.
