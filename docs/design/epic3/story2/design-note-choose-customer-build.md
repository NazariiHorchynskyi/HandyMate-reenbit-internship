# Design Note: 3.2-T2c. Build the Choose customer screen and New customer from it
**Task:** [3.2-T2c Build the Choose customer screen and New customer from it](https://github.com/Reenbit/camp-2026-mmartsinko/issues/222) (Story 3.2: "Choose or add a Customer for a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-25

## 1. What this touches
**Client only.** This task builds the Choose customer screen and New customer from it, makes the 30 tests of 3.2-T2b pass without changing what they expect ([tests design note](design-note-choose-customer-tests.md), `features/jobs/choose-customer/choose-customer.spec.ts`) and matches the 3.2-T2a layouts ([layouts design note](design-note-choose-customer-layouts.md), `layouts/choose-customer/`).

**The contract (agreed with the team on 25.11):** Andriy's `<app-choose-customer (chosen) (closed)>` from 3.1-T2b, shown by the New Job page in place of its form, which stays mounted. No route: the card allows "a full-screen panel inside the New Job page". The New Job page side is 3.1-T2c's; here the 3.2-T2b test host plays it.

What changes:
- **The move:** the Customer code the screen reuses goes from `features/customers/` to a new `shared/customers/` (agreed on 25.11), and four small contact helpers it depends on go from other features to `shared/validation/` (section 4.1, agreed with the developer on 25.11).
- **The search:** `searchCustomers` is split, so Choose customer gets the matched Customer with its phone, and the Customers screens get exactly what they get today.
- **A new shared header** with a text back control (link or button), and the new **row component** `ChooseCustomerRow`.
- **`CustomerForm`:** two options for this flow, the toast text and **Choose {name}** in the duplicate banner.

**Not in this task:** the New Job page (3.1-T2c), browser Back while the screen is open (the New Job page's), search by email, editing or archiving a Customer here, `epics.md`, `EXPERIENCE.md`, `DESIGN.md`, Andriy's 3.1 files.

## 2. Data flow
1. **Open.** The New Job page shows `<app-choose-customer>`. It asks `GET /api/customers` (active only) through `CustomersClient` and focuses its own panel (no keyboard pops up).
2. **Wait or fail.** Skeleton rows after 300 ms; on no signal or a server error, the danger banner "Couldn't load. Check your signal and try again." with **Try again**, which asks again. The Search field stays in both, as in the layouts.
3. **Search.** Each key filters the loaded list in the browser (`matchCustomers`: name ignoring case and accents, or phone digits). Each match carries the phone to show: the one that matched, else the first.
4. **Choose.** A tap on a row emits `chosen` with `{ id, name, email, phones, addresses: [firstAddress] or [] }`.
5. **New customer.** Opens `CustomerForm` over the screen with `initialName` = the trimmed search text.
   - **Save** sends `POST /api/customers` (the form's own `CustomerService`), shows the toast "Customer saved." and emits `saved`; the screen emits `chosen` with the answer (its Addresses as `{ text }`).
   - **409 duplicate phone:** the banner shows **Choose {name}** and **Save anyway**. **Choose {name}** emits the duplicate's `{ id, name }`; the screen takes that Customer from the loaded list, or reads `GET /api/customers/{id}` when it is not there, and emits `chosen`. Nothing else is sent.
   - **Cancel, ✕, Esc:** the form closes (asking "Discard changes?" when changed); the screen keeps its search, and the focus goes to **New customer**.
6. **Back.** "‹ New job" (or Esc on the screen) emits `closed`.

## 3. Alternatives

### A. The helpers the Customer code takes from other features
`customer-form.ts` and `customer-validators.ts` import `isValidEmail` (`features/auth/shared/auth-validators.ts`), `cleanAddress` and `phonesToSend` (`features/company-profile/company-profile-validators.ts`) and `normalizePhone` (`features/onboarding/onboarding-validators.ts`). In `shared/` these imports would break "`shared/` never imports from `features/`".
#### Option A1: move the four pure helpers to `shared/validation/contact-rules.ts`
- **Pros:**
  - No import from `shared/` into `features/`; the same step as `errorMessages` in 2.5-T2c.
  - The helpers mirror server rules every contact form must apply the same way, which is what `shared/validation/` holds.
- **Cons:**
  - Touches import lines in auth, company-profile and onboarding (other people's code) and moves their tests; about 60 changed lines.
#### Option A2: move only the Customer code; keep the four imports into `features/`
- **Pros:**
  - Only the agreed files change.
- **Cons:**
  - Breaks the rule the move is for; lint does not catch it.

### B. What the Choose customer rows are built from
`searchCustomers` returns `CustomerRow { id, name, meta }`, where `meta` is the matched phone, else the first phone, else the first Address. Choose customer needs the email and never the Address.
#### Option B1: split the search: `matchCustomers` returns `{ customer, phone }`; `searchCustomers` maps it to `CustomerRow` as today
- **Pros:**
  - One search rule for both screens; the Customers rows don't change by construction, and the existing `toEqual` tests of `customer-search.spec.ts` already pin their shape.
  - The row component gets the whole list item, as the 3.2-T2b stub expects.
- **Cons:**
  - One more exported function.
#### Option B2: add `email` and `phone` to `CustomerRow`
- **Cons:**
  - The Customers rows change shape, and the existing tests' expected rows must change.

### C. The header with "‹ New job"
The app's screen header (`layout/provider-shell/screen-header/`) is one per shell, reads its title and ← Back from the route, and has an icon-only Back. The screen is a panel with no route, drawn over the New Job sheet, whose scrim covers the shell header, and a feature may not import from `layout/`.
#### Option C1: a new presentational `shared/ui/back-header/`: the back control on the first row, the title under it
- **Pros:**
  - Draws the 3.2-T2a header exactly (two rows, no bell). Takes `backLink` (a link, for "‹ Jobs" on the Job screen in 3.4) or, without it, renders a button that emits `back`.
  - The shell's header and every screen using it stay unchanged.
- **Cons:**
  - Two header components; 3.4 has to decide how its route shows this one instead of the shell's.
#### Option C2: make the shell's `ScreenHeader` presentational and reuse it here
- **Cons:**
  - Rewrites Nazarii's route-driven header used by every screen, for a look (two rows, no bell) no other screen has yet.

### D. How `CustomerForm` learns this flow
#### Option D1: two inputs and one output: `savedMessage` (default "Saved."), `chooseDuplicate` (default false) and `duplicateChosen`
- **Pros:**
  - The defaults keep the Customers tab exactly as it is; its tests prove it.
  - The banner, its focus and Save anyway stay in the form.
- **Cons:**
  - The form knows a second flow exists.
#### Option D2: the screen shows its own toast and its own duplicate banner
- **Cons:**
  - The form shows "Saved." and its banner anyway; hiding them needs the same inputs.

## 4. Chosen approach and why
1. **A1, the helpers to `shared/validation/contact-rules.ts`.**  
   **Reason:** the move exists to keep features apart; leaving four imports into `features/` would move the problem, not fix it. Only the place and the imports change, with their tests; agreed with the developer on 25.11 (see Differences). See 4.1.
2. **B1, `matchCustomers` and `searchCustomers` on top of it.**  
   **Reason:** one search rule, and the Customers screens can't change. See 4.2.
3. **C1, a new shared `BackHeader`.**  
   **Reason:** the shell's header can't sit in this panel, and every other screen stays as it is; "‹ Jobs" in 3.4 reuses the new component. Agreed with the developer on 25.11. See 4.3.
4. **The screen** (`features/jobs/choose-customer/`): a full-screen panel, see 4.4.
5. **The row** (`features/jobs/choose-customer-row/`): see 4.5.
6. **D1, `savedMessage`, `chooseDuplicate` and `duplicateChosen` on `CustomerForm`.**  
   **Reason:** the smallest change that keeps the Customers tab as it is. See 4.6.
7. **The card's Open 1 is closed:** **BA decision (the BA intern, 25.11): "Choose {name}"** (for example "Choose Linda Brown"), as the 3.2-T2b tests expect; the card proposed "Use {name}".
8. **The card's Open 2:** a Customer archived on another device while the screen is open can still be chosen, as proposed: the list is not reloaded, and the server accepts archived Customers (3.1-T1b).
9. **The card's state question:** a full-screen panel inside the New Job page (the team's decision), so the New Job values stay without a draft service.
10. **Differences, recorded here:**
    - **Beyond the agreed move:** the four helpers (`isValidEmail`, `cleanAddress`, `phonesToSend`, `normalizePhone`) move from auth, company-profile and onboarding to `shared/validation/contact-rules.ts`; agreed with the developer on 25.11, part of the move commits (PR 1).
    - **The card says "add it to the shared header":** the shell's header stays as it is; the back control is in the new `shared/ui/back-header/`, which "‹ Jobs" in 3.4 reuses (agreed with the developer on 25.11).
    - **The card asks for a route** (`/jobs/new/customer`): built as Andriy's component contract, agreed with the team on 25.11.
    - **The card's Open 1 proposed "Use {name}":** built as "Choose {name}" (BA decision, 25.11).

### 4.1 The move
Paths under `src/client/src/app/`. `git mv`, then import lines only; its own commit, every existing test passing.

| From | To |
| --- | --- |
| `features/customers/customer-search.ts`, `.spec.ts` | `shared/customers/` (same names) |
| `features/customers/customer.service.ts`, `.spec.ts` | `shared/customers/` |
| `features/customers/customer-errors.ts`, `.spec.ts` | `shared/customers/` |
| `features/customers/customer-validators.ts`, `.spec.ts` | `shared/customers/` |
| `features/customers/customer-messages.ts` | `shared/customers/` |
| `features/customers/customer-form/` (the form and `archive-customer-button`, with their specs and styles) | `shared/customers/customer-form/` |

- **Stays in `features/customers/`:** `customers-page/`, `archived-customers-page/`, `customer-page/`, `customers.routes.ts` with its spec, `_customer-list.scss`. Their imports point to `shared/customers/`. No other file imports the moved ones (`provider-routes.ts` loads only `customers.routes.ts`).
- **Same depth** (`features/customers/` and `shared/customers/` are both two levels under `app/`), so most relative imports don't change.
- **`shared/validation/contact-rules.ts`** (new, with the moved tests in `contact-rules.spec.ts`): `EMAIL_MAX_LENGTH`, `normalizeEmail`, `isValidEmail` from `auth-validators.ts`; `normalizePhone` from `onboarding-validators.ts`; `cleanAddress`, `phonesToSend` from `company-profile-validators.ts`. `phonesToSend` keeps its two forms; the Company profile form is typed as `{ phone1, phone2 }`, not by its model, so no caller changes. The rest of those three files stays and imports from the new file.
- **The 3.2-T2b spec** doesn't change: it imports nothing from `features/customers`.
- **`client.md` text** (last commit), added to the `shared/` exceptions:
  > `shared/customers/` is the Customer code shared by the Customers tab and Choose customer (from the New Job form): the search, `CustomerService`, the Customer validators, errors and messages, and the New and Edit Customer form. Like `shared/items/`, it calls the API only through `CustomerService` and the generated client. `shared/validation/contact-rules.ts` holds the email, phone and address rules that every contact form applies the same way.

### 4.2 The search rows
- `matchCustomers(items, text): CustomerMatch[]`, where `CustomerMatch` is `{ customer: CustomerListItemResponse; phone: string | undefined }` (10 digits: the phone that matched, else the first; none when the Customer has no phone).
- `searchCustomers` maps each match to `CustomerRow { id, name, meta }` as today (`meta`: the formatted phone, else the first Address).
- **The name clash:** the search's `CustomerRow` interface and Andriy's `CustomerRow` component keep their names. Choose customer never imports the interface (it uses `CustomerMatch`), and the New Job page never imports the search, so no file holds both.
- **Pinning (3.2-T1 entry in `deferred-work.md`):** in `customer-search.spec.ts`, a Customers row has only `id`, `name` and `meta` and never the email, and a part of an email finds nobody; in `customers-page.spec.ts` and `archived-customers-page.spec.ts`, one test each that a row shows no email. The entry is then closed.

### 4.3 The header
`shared/ui/back-header/back-header.ts`, `app-back-header`:
- `backLabel = input.required<string>()`, `backLink = input<string>()`, `heading = input.required<string>()`, `headingId = input<string>()` (so the panel's dialog can be labelled by the title), `back = output<void>()`.
- First row: with `backLink` an `<a [routerLink]>`, else a `<button type="button">` that emits `back`. The chevron icon is hidden from screen readers, so the name is the word ("New job"); blue text, 48 px high, pressed fill.
- Second row: the title, `<h2>` (inside a dialog, as the sheets), 22 px bold, wraps. A white bar with the bottom border, as the 3.2-T2a layouts.
- A small spec: the button emits `back`; with `backLink` it is a link to it; the title.
- The shell's `ScreenHeader` doesn't change.

### 4.4 The screen
`ChooseCustomer` (the stub becomes the screen), outputs `chosen` and `closed` as they are.
- **Panel:** `role="dialog"`, `aria-modal="true"`, labelled by its title, `tabindex="-1"`, fixed over the whole viewport (`z-index` of the sheet, earlier in the DOM than the form's sheet, so New customer opens over it). It matches Andriy's stand-in, which finds the dialog "Choose customer". Its body scrolls; the action bar stays at the bottom.
- **Header:** `<app-back-header backLabel="New job" heading="Choose customer" (back)="closed.emit()">`.
- **List:** `rxResource` on `CustomersClient.listCustomers()` (no `archived`), `screenStateOf` for the state, as the Customers tab.
- **Search:** the label **Search customers**, placeholder "Name or phone", the search icon; the counter "11 customers" / "0 customers found" (`counterText`, `role="status"`). Not shown in the empty state.
- **States** through the shared `ScreenState`: the skeleton rows (three lines and a ›, as in `choose_customer_loading`), "No customers yet." / "Add your first customer." with the customers icon, the error text `CUSTOMER_LOAD_ERROR_MESSAGE` with **Try again**.
- **No findings:** "No one called '{text}'." and "Check the spelling or add a new customer.", no button (only New customer, below).
- **New customer** in the shared `StickyActionBar`, full width, no "+".
- **Focus:** on open, the panel; when the form closes, **New customer** (as on the Customers tab). When the screen closes, the New Job page focuses its Customer row (3.1-T2c's).
- **Esc** on the panel emits `closed`, unless the form's sheet has taken it (`defaultPrevented`).
- **Opening again:** the host removes the screen on close, so each opening loads the list again with an empty search (the 3.2-T2b deferred entry is closed by this, no test).

### 4.5 The row component
`ChooseCustomerRow` (the stub), `app-choose-customer-row`: `customer` (`CustomerListItemResponse`, as the stub), `phone = input<string>()` (the digits to show), `pressed = output<void>()`.
- One `<button type="button">` holding the name (18 px bold), the email and the phone formatted as `(555) 234-5678` (16 px grey), each on its own line, and the › icon (hidden from screen readers). No phone, no third line; never the Address.
- At least 64 px high (the row token), the Customers tab card look, pressed: the light blue fill and the 2 px blue border of the layouts. Long names and emails wrap (`overflow-wrap: anywhere`).

### 4.6 New customer and `CustomerForm`
- **Already there:** `initialName`, and no "Save to Customers" option (the form never had one).
- **New:** `savedMessage = input(SAVED_MESSAGE)` for the toast; `chooseDuplicate = input(false)`: the duplicate banner's first action becomes the button **Choose {name}** (no link), which emits `duplicateChosen` with `{ id, name }`. **Save anyway** stays. Choose customer passes `savedMessage="Customer saved."` and `[chooseDuplicate]="true"`.
- **The Customers tab** sets neither, so it keeps "Saved." and **Open existing customer**; `customer-form.spec.ts` and the Customers specs prove it. Two new tests in `customer-form.spec.ts`: the toast text and **Choose {name}** emitting the duplicate.
- **After the 409:** the screen takes the Customer from the loaded list (the list item has the email, phones and first Address). When it is not there (archived, or added on another device), it reads `GET /api/customers/{id}`; if that fails, the toast "Couldn't load. Check your signal and try again." and the form stays open with everything typed.
- **Choose {name}** drops what was typed without "Discard changes?", as the tests expect (question in section 7).

### 4.7 How to check it by hand
A temporary harness page, **not committed**: a route outside the guards with a host that plays the New Job form and opens `<app-choose-customer>`, and an HTTP interceptor that answers `GET` and `POST /api/customers` with the 3.2-T2a sample Customers (list, empty, error, slow, duplicate, chosen by a query parameter). Screenshots at 360×800, scale 1, with headless Chrome through the DevTools protocol (as in 2.5-T2c), next to my 3.2-T2a PNGs: list, search, phone search, no findings, empty, loading, error, New customer prefilled, duplicate. Also by hand: the pressed row, the focus after the form closes, 200% text. The harness is removed after.

### 4.8 Commits and PR size
Commits, each ending with "(3.2-T2c)": (a) the move, (b) the search with the pinning tests, (c) the back header, (d) the row, (e) the screen with the 3.2-T2b tests green, (f) the `CustomerForm` options, (g) the styles; then the review fixes.
- (a) with A1: about 120 changed lines (imports, `contact-rules.ts` and its moved tests).
- (b) about 70; (c) about 130 with the spec; (d) about 80; (e) about 250; (f) about 60 with the tests; (g) about 150.
- This note about 250; `client.md` and `CLAUDE.md` about 10.
- **Total about 1,100, over the 1,000 limit, so two PRs** with no history rewrite, as in 2.5-T2c (agreed): **PR 1** this note, the helpers move and the Customers move, every test passing at its last commit, about 370 lines; **PR 2** the rest, based on PR 1's branch, about 750.

## 5. Risks and impact
1. **The move touches the Customers tab and, with A1, auth, company-profile and onboarding imports.** A wrong path breaks the build, not behaviour; the move is one commit with every existing test passing before anything else changes.
2. **Open PRs on the moved files** (Customers, Company profile, onboarding, auth) would conflict; the team should not change them until PR 1 is merged.
3. **`CustomerForm` gains options.** If they leaked into the Customers tab, it would show "Customer saved." or lose **Open existing customer**; the defaults and the existing specs guard it.
4. **One `app-choose-customer` after 3.1 and 3.2 meet in `main`:** 3.1-T2c must import ours and drop its stand-in (deferred entry of 3.2-T2b, stays open).
5. **The panel over the New Job sheet:** the real page must hide its sheet while the panel shows (the test host does); the panel's `z-index` equals the sheet's, so the DOM order puts New customer on top. Checked by hand only, with the harness.
6. **The sticky action bar** is built for the shell (it publishes its height for the toast); inside a fixed panel it must sit at the bottom with no tab bar under it. Checked with the screenshots.
7. **Choose {name} for a Customer not in the list** sends a `GET`; on failure the Provider stays in the form. Not covered by the 3.2-T2b tests.
8. **Not testable in jsdom:** the pressed look, wrapping, 64 px rows, the panel over the sheet, 200% text. Checked by hand (4.7).

## 6. Technologies
- Angular – 22.2.4 (standalone, signals, Signal Forms, `rxResource`).
- TypeScript – 6.0.3; RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3.
- Google Chrome headless through the DevTools protocol, for the screenshots (not committed).

## 7. Questions for the BA/QA intern
- **Requirements:** when every Customer is archived (`items: []`, `archivedCount > 0`), should Choose customer say "No customers yet." (the card's text, built) or "All your customers are archived." as the Customers tab? **Answered** by the BA on 25 Nov: "All your customers are archived." (section 10).
- **Acceptance criteria:** **Choose {name}** drops what was typed without "Discard changes?" (from 3.2-T2a, still open; built as the tests expect).

## 8. Estimate
2 Hours.

Compared with 2.5-T2c (the move and Add new item in the picker: estimated 2.5 h, about 1 h actual): the same parts (note, move, form option, logic made green by fixed tests, styles from layouts, harness and screenshots, reviews), plus the helper move, a new header and a new row, but no PNG re-export and no checkbox.

- this note – 0.3 h;
- (a) the move and the helpers, all tests green – 0.25 h;
- (b)–(d) the search, the header, the row – 0.3 h;
- (e)–(f) the screen and the form options, the 3.2-T2b tests green – 0.35 h;
- (g) the styles – 0.2 h;
- the harness, screenshots, checks by hand – 0.25 h;
- `bmad-code-review`, `bmad-review`, fixes, `npm run check`, `npm audit` – 0.35 h.

## 9. Progress
- **2026-11-25, done** as in sections 4.1–4.7, on `task/choose-customer-#222` (from `task/choose-customer-tests-#221`, no upstream).
- **Commits:**
  - this note (`84a46d5`);
  - (a) the contact rules to `shared/validation/contact-rules.ts` (`b5f8e4f`) and the Customer code to `shared/customers/` (`5642476`), every existing test passing after each;
  - (b) `matchCustomers` and the pinning tests (`5ef25c0`); (c) `BackHeader` (`ac917e5`); (d) `ChooseCustomerRow` (`49f78a6`);
  - (e) the screen (`5e58a68`, 28 of the 30 tests green); (f) the `CustomerForm` options (`0d75801`, all 30 green); (g) the styles (`e8091d5`);
  - the two tests asked for in Andriy's review of 3.2-T2b, approved by the developer (`25a3d62`, "(3.2-T2b review)");
  - the review fixes (`30aaf97`, `363d62d`).
- **Changed from this note:**
  - **The 3.2-T2b spec** changed beyond its imports, in one separate commit, approved by the developer after Andriy's review: the second-choice test chooses Mike (who has an Address) and checks the first Address is kept; a new test taps **Save anyway** (the second `POST` with `saveAnyway: true`, `chosen`, "Customer saved."). The spec now has 31 tests.
  - **`choose-customer.build.spec.ts`** (7 tests) holds what the build adds beyond the 3.2-T2b contract, so the contract spec stays as reviewed: Choose {name} for a Customer not in the list (read, failed read with the toast, double tap, a late answer after Discard, a failed list), no Address handed over as `[]`, Esc, the focus.
  - **`CUSTOMER_SAVED_MESSAGE`** is in `customer-messages.ts`, not in the screen.
  - **Esc in the search field with text** clears the text (in every browser) and does not close the screen.
  - **`BackHeader`:** the bar is full width with its content in the page column; the back control is pulled 12 px into the margin so the chevron lines up with the title.
- **Review** (`bmad-code-review`: four layers; then `bmad-review`: three lenses): patched a `value()` read of a failed list, a second tap and a late answer of the Choose {name} read (now a token dropped when the form opens, closes or saves), Esc in the search, and missing tests (each new guard shown to fail its test when removed). Rejected with reasons: an archived Customer chosen (the card's Open 2), Name prefilled with a phone search and "No one called '555'" (the card's texts), the search shown in the error state (the layouts), the Customers tab's bits in `shared/customers/` (the agreed move).
- **Deferred** (`deferred-work.md`): the panel's focus trap (with the New Job page, 3.1-T2c), a busy state for Choose {name} while it reads, the shared form's `/customers/{id}` link. Closed there: the 3.2-T1 email entry and five 3.2-T2b entries; the all-archived empty state stays a BA question (section 7).
- **Checks:** `npm run check` passes, 2,026 tests (the 31 of 3.2-T2b, 20 new); the build shows only the existing `company-profile-form.scss` budget warning. One full run failed one test once while the review agents ran in parallel ("expected 1 to be +0"); three runs after it passed, so it was not reproduced. `npm audit --omit=dev`: 0 vulnerabilities.
- **Screenshots** at 360×800 with headless Chrome through the DevTools protocol, from a harness page that was not committed: list, scrolled, search, phone search, no findings, empty, loading, error, New customer prefilled, duplicate, plus the pressed row and 200% text. They match the 3.2-T2a PNGs except: the shared empty state's icon is smaller and higher (the shared `ScreenState`), the duplicate banner's actions are centred with **Save anyway** as a text button (the existing Customer form banner), and long emails break at a different letter (font metrics).
- **PR size:** three PRs, no history rewrite. **PR 1** this note and the two moves, up to `5642476`: 567 lines. **PR 2** the build with its styles, up to `e8091d5`: about 890. **PR 3** the 3.2-T2b review tests, the review fixes, this progress and the rules: about 480.
- **Actual:** about 1 h 10 min (2026-11-25, about 13:00–14:10), including the reading, this note and the wait at stop 1; the estimate was 2 h.

## 10. Changes after the BA decisions of 25 Nov

On 25 Nov 2026 the BA changed four things about Choose customer (`epics.md` Story 3.2 and UX-DR18, the P-10, P-28 and Customer picker rows of `EXPERIENCE.md`, on `main`). They win over the 3.2-T2b and 3.2-T2c cards; the developer approved changing the 3.2-T2b tests for exactly these four points. Built on `task/choose-customer-ba-changes-#222` (from `feature/3.2-choose-or-add-customer`, no upstream), issue #222.

- **What changed:**
  - **No findings:** "No one called '{text}'." and, under it, the secondary button "Add '{text}' as a new customer" (no "+"), which opens the Customer form with the Name from the search text. "Check the spelling or add a new customer." is gone. **New customer** stays at the bottom.
  - **New customer** always opens an empty form, even with text in the Search field.
  - **All Customers archived** (`items: []`, `archivedCount > 0`): no Search field, `ALL_ARCHIVED_MESSAGE` ("All your customers are archived.", the text and state of the Customers tab), **New customer** at the bottom. Section 7's question is closed by this.
  - **No toast after Save** from Choose customer: `CustomerForm` has `savedToast = input(true)` instead of `savedMessage`, and Choose customer passes `false`. The Customers tab sets nothing, so it keeps "Saved."; `CUSTOMER_SAVED_MESSAGE` is removed. **Choose {name}** is unchanged.
  - **Focus:** when the form closes, the focus goes back to the button that opened it (New customer or "Add '{text}'"), kept in a signal.
- **Tests changed:**
  - `choose-customer.spec.ts` (3.2-T2b): the no-findings test (the Add button, no "Check the spelling…"); the "Lin" test split in two (New customer opens an empty Name; the Add button fills in "Lin", which can be changed); a new all-archived test; the Save test and the Save anyway test now check that no toast is shown. 33 tests.
  - `choose-customer.build.spec.ts`: two focus tests (the Add button gets the focus back; New customer gets it back also when the Add button is on the screen). 9 tests.
  - `customer-form.spec.ts`: the `savedMessage` test became the `savedToast` test (no toast, `saved` still emitted); "Saved." by default stays covered by its existing tests.
- **Layouts** (my 3.2-T2a canvas): `choose_customer_no_findings` (the Add button), `new_job_customer_chosen` (no toast) and the new `choose_customer_all_archived` (from the empty artboard), exported to `layouts/choose-customer/` at 360×800, 1x, with headless Chrome as before; the canvas Decisions note is updated.
- **Review** (`bmad-code-review`, four layers): patched the focus after the form closes (an explicit opener instead of guessing it from the Name, and a test with both buttons on the screen), a long comment line, and two comments. Rejected: a test for "Saved." by default (already covered). Not in these four points: "Add '555' as a new customer" after a phone search fills the Name with digits, as on the Customers tab; the all-archived entry of `deferred-work.md` can be closed there.
- **Commits:** the failing tests (`87fc097`), the code (`95676fc`), the review fixes (`6787fbb`), these layouts and notes.
- **Actual:** about 30 min (2026-11-25, about 18:20–18:50), including the reading and the review.
