# Design Note: 3.2-T2b. Tests: Choose customer screen and New customer from it
**Task:** [3.2-T2b Tests: Choose customer screen and New customer from it](https://github.com/Reenbit/camp-2026-mmartsinko/issues/221) (Story 3.2: "Choose or add a Customer for a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-25

## 1. What this touches
**Client only, tests first.** The failing Vitest component tests for 3.2-T2c ([#222](https://github.com/Reenbit/camp-2026-mmartsinko/issues/222)): the Choose customer screen opened from the Customer row of the New Job form, and the New customer sheet opened from it, as drawn in the 3.2-T2a layouts (`layouts/choose-customer/`) and as the card of 25 Nov (about 12:00) words it. Every new test compiles and fails; every existing test still passes.

**The contract is Andriy's merged 3.1-T2b:** the New Job page shows `<app-choose-customer (chosen)="..." (closed)="...">` in place of its form, which stays mounted with every value kept. `chosen` returns the Customer (`id`, `name`, `email`, `phones`, `addresses`), `closed` returns nothing.

**Stubs in the code,** empty templates, with the doc comment "Stub for 3.2-T2b; 3.2-T2c builds it", in new folders of `src/client/src/app/features/jobs/` (no file of the 3.1 branch is there):
- `choose-customer/choose-customer.ts`: `ChooseCustomer` (`app-choose-customer`) with the outputs `chosen` (`ChosenCustomer`, the shape of Andriy's spec) and `closed`;
- `choose-customer-row/choose-customer-row.ts`: `ChooseCustomerRow` (`app-choose-customer-row`) with the input `customer` (`CustomerListItemResponse`); `CustomerRow` is taken by the 3.1 New Job form.

**Spec:** `choose-customer/choose-customer.spec.ts` (30 tests). The server is stubbed at the HTTP level (`provideHttpClientTesting`, `HttpTestingController`: `GET /api/customers`, `POST /api/customers`), so the spec imports nothing from `features/customers`. No file of the Customers feature, of the 3.1 branch or of `shared/` changes.

**Not in this task:** the build (3.2-T2c), the real New Job form (3.1-T2c), search by email.

## 2. Data flow
The tests read the screen, the requests the page sends and the outputs it emits.

1. **Open.** A test host plays the New Job form; a tap on its Customer row hides the form (still mounted) and shows `<app-choose-customer>`.
2. **List.** The screen asks `GET /api/customers` (never `archived=true`) and shows the Customers in the server's order, skeleton rows while it waits, the error with **Try again** if it fails. Typing filters the rows in the browser, by name or phone digits.
3. **Choose.** A tap on a row emits `chosen` with that Customer; the host shows it in its Customer row and applies the 3.1 Address rule.
4. **New customer.** The Customer form opens over the screen with Name from the search text; Save sends `POST /api/customers`, shows "Customer saved." and emits `chosen` with the saved Customer. **Changed after the BA decisions of 25 Nov:** New customer always opens an empty form, only "Add '{text}' as a new customer" fills in the Name, and Save shows no toast. Cancel goes back to the list with the search kept.
5. **Back.** "‹ New job" emits `closed`; the host shows its form with every value.

## 3. Alternatives

### A. The New Job form in these tests
#### Option A: a test-only host in our spec that plays the New Job form
- **Pros:**
  - No file of ours where Andriy's are: no conflict when 3.1 and 3.2 reach `main`.
  - Shaped like his spec (the dialog "New Job", the Customer row button, the field "Address", the same texts), so 3.2-T2c switches to the real form with small changes.
- **Cons:**
  - The Address rule and Discard are test code: those tests check what our screen emits and that it sends nothing more, not the real form.
#### Option B: base the branch on `feature/3.1` and use his stubs
- **Cons:**
  - Our PR would carry all of 3.1's open work; his stubs are empty, so the form would be stubbed anyway.
#### Option C: our own copies of his stub files
- **Cons:**
  - The same paths (`jobs.routes.ts`, `new-job-page`, `customer-row`) changed in two story branches collide in `main`.

### B. How the server is stubbed
#### Option A: HTTP level, `HttpTestingController` with the generated `CustomersClient`
- **Pros:**
  - No import from `features/customers`: the spec keeps working when 3.2-T2c moves the Customers code to `shared/customers/`.
  - Checks the real request (method, URL, `archived`, body), and `verify()` catches any request not expected (an archive, a delete, a Job).
- **Cons:**
  - Answers are flushed as JSON blobs, a little more code per test.
#### Option B: a stubbed `CustomersClient` or `CustomerService`
- **Cons:**
  - `CustomerService` lives in `features/customers` (crosses the boundary); the client stub depends on which methods the build calls.

## 4. Chosen approach and why
1. **The contract: Andriy's `app-choose-customer` with `chosen` and `closed`, not a route.**  
   **Reason:** his merged tests already fix it, and the form stays mounted under the screen (his Visits decision B), so the typed values survive without a state service. The card's "route" is in Differences; if the team wants a route, only the opening and back tests and the stub change.
2. **A: Option A, a test-only host.** It is a dialog named "New Job" with the Customer row button (the hint "Choose customer", or name, email and the phone formatted), the fields "Address" and "Job description", **Add visit** (adds a fixed Visit line) and **Discard** (sends nothing, records that the form was discarded). While Choose customer is open its form is `hidden`. It applies the 3.1 rule: the first `chosen` fills the Address with `addresses[0].text`, a later one keeps it.
3. **B: Option A, HTTP level.** **Reason:** the spec stays inside `features/jobs`, and lint passes.
4. **Files:** `features/jobs/choose-customer/` and `features/jobs/choose-customer-row/`, names that are not Andriy's. **Reason:** only the New Job form uses the screen.
5. **New Job values survive:** the test fills the host (Customer, Address, description, a Visit), opens Choose customer, opens and cancels New customer, taps "‹ New job", and checks every value. It pins that our screen emits only `closed` and nothing else (no `chosen`); how the real form hides and keeps focus is 3.1-T2c's and 3.2-T2c's.
6. **Elements are found by role, accessible name and visible text,** never by CSS class or a child tag, as in 2.5-T1b and 3.1-T2b. "‹ New job" is the button named "New job"; a shown element has no `hidden`, `inert` or `aria-hidden` ancestor. The skeleton is the shared screen state's: `aria-busy="true"` with placeholder rows hidden from screen readers.
7. **Tests (30):**
   - **Opening and back (3):**
     - a tap on the Customer row shows "‹ New job", the title "Choose customer", the field "Search customers" and New customer, and hides the New Job form;
     - "‹ New job" emits `closed` and the form comes back with the Customer, Address, description and Visit unchanged;
     - the same after New customer was opened and cancelled.
   - **Loading and error (2):** skeleton rows while the list loads; "Couldn't load. Check your signal and try again." with **Try again**, which asks again and shows the rows.
   - **List and rows (4):**
     - the rows are in the server's order, one `GET /api/customers` without `archived=true`;
     - a row shows the name, the email and the phone as `(555) 234-5678`;
     - a Customer without a phone has no phone line;
     - a row is one tap target (one button or link holding the name, email and phone, nothing else to tap inside).
   - **Choosing (3):**
     - a tap emits `chosen` with that Customer, and the Customer row shows name, email and phone;
     - the first choice fills the Address;
     - choosing again replaces the Customer and keeps the Address.
   - **Search (6):** one character filters at once; part of a name, ignoring case and accents ("jose" finds José Ortiz); phone digits whatever the formatting (`234-56`, `(555) 234`); a Customer without a phone by the name; part of an email finds nobody; clearing shows every Customer.
   - **Empty and no findings (2):**
     - no Customers → no Search field, "No customers yet." and "Add your first customer.", New customer;
     - "Lin" → the field keeps "Lin", "No one called 'Lin'." and "Check the spelling or add a new customer.", New customer, no rows. **Changed after the BA decisions of 25 Nov:** the button "Add 'Lin' as a new customer" (no "+") instead of the sentence; a new test for all Customers archived.
   - **New customer (10):**
     - no "+" or icon, shown with the list, a search and no findings (the empty state is checked above);
     - an empty Search opens the dialog "New customer" with an empty Name;
     - with "Lin" the Name is "Lin" and can be changed;
     - an empty form shows the Name and Email errors and sends nothing;
     - there is no "Save to Customers" option;
     - Save sends `POST /api/customers` and emits `chosen` with the saved Customer; the form shows it and its first Address;
     - Cancel returns to Choose customer, nothing is sent, the Search keeps "Lin";
     - a Customer made here, then Discard on New Job → no request after the `POST`: no Job, no archive, no delete;
     - **from the layouts:** after Save the toast is "Customer saved.", not "Saved."; **Changed after the BA decisions of 25 Nov:** no toast, in this test and the Save anyway test;
     - **from the layouts:** the duplicate phone banner shows **Choose {name}**, which emits `chosen` with the existing Customer and sends no second `POST`.
8. **Differences, recorded here:**
   - **The card asks for "the Choose customer route and page";** the tests follow Andriy's component contract (decision 1). The developer is confirming it with Andriy and Nazarii.
   - **"‹ New job" in sentence case,** as the card says (24 Nov); the 3.2-T2a layouts still show "‹ New Job".
   - **The Address rule:** the card and Andriy's tests say choosing again keeps the Address; my 3.2-T2a note (4.8) proposed replacing an untouched previous Address. The tests follow the card.
   - **Add job** is in the bottom bar (Andriy's newest layouts), not on the Jobs screen; New Job is the route `/jobs/new`.
   - **Two tests from the layouts,** not in the card: "Customer saved." and **Choose {name}**. **Changed after the BA decisions of 25 Nov:** the toast test now checks that no toast is shown.

## 5. Risks and impact
1. **The contract may still change:** if the team chooses a route, the opening and back tests and the stub change; Andriy's spec would change too.
2. **Feature imports:** the build reuses `customer-search.ts`, `CustomerForm` and `customer-messages.ts` from `features/customers`; it must move them to `shared/customers/` (and update the Customers imports). The spec needs no change for it: it imports nothing from there.
3. **Host-only checks:** the Address rule and Discard are played by the host, so these tests prove our side only; the real form's side is in Andriy's spec.
4. **Payload shape:** the list has only `firstAddress`, so `chosen` from a row carries at most one Address; Andriy's form reads only `addresses[0]`, which is enough.
5. **The form's texts:** "Customer saved." and **Choose {name}** need options on the shared Customer form without changing the Customers tab (its tests must stay green). **Changed after the BA decisions of 25 Nov:** the option is `savedToast` (off here), not a text.
6. **Red build** on the story branch until 3.2-T2c is merged (the PR is red on purpose).

## 6. Technologies
- Angular – 22.2.4 (standalone, signals, `TestBed`, `provideHttpClientTesting`, `HttpTestingController`).
- Vitest – 5.0.5 with jsdom 30.1.3; TypeScript – 6.0.3; RxJS – 7.8.2.
- Helpers: `formatPhone`, `ToastService`, `SKELETON_DELAY_MS`; the role-based helpers of `new-job-page.spec.ts` (3.1) and `item-picker.spec.ts`.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** **Choose {name}** drops what was typed in the form without "Discard changes?" (from 3.2-T2a, still open).
- **Testing:** a Customer archived on another device while Choose customer is open (not tested here).

## 8. Estimate
2.75 Hours.

Compared with 2.4-T1a (server tests and stubs, about 1 h 10 min): about twice the tests (30), a test host for the New Job form and HTTP-level answers; the Customers and New Job specs give the data and the helpers to copy, and the stubs are two empty components.

- stubs and the test host – 25 min;
- the tests (30) – 1 h 30 min;
- red check, lint, two reviews and fixes – 45 min.

## 9. Progress
- **2026-11-25, done** as in section 4, on `task/choose-customer-tests-#221` (from `feature/3.2-choose-or-add-customer`, no upstream):
  - this note (`93a035f`), rewritten after the card of 25 Nov (about 12:00) and the developer's reply: Andriy's component contract instead of a route and a state service, the server stubbed at the HTTP level, "‹ New job", skeleton rows, the email search test, no "Save to Customers";
  - the stubs `ChooseCustomer` (`chosen`, `closed`) and `ChooseCustomerRow` (`customer`) with empty templates (`96a5950`);
  - `choose-customer.spec.ts`, 30 tests (`35c6c17`), fixed after `bmad-code-review` (`645410f`) and `bmad-review` (`9b4a677`).
- **Red check:** all 30 new tests fail on the empty stubs, each on an assertion or a "No … is shown" from a helper (no compile error, crash or timeout); the 1976 existing tests pass; lint, format check and build pass. A throwaway build of the screen (never committed) passed 28 of them; the other two need the Customer form changes of 3.2-T2c ("Customer saved.", **Choose {name}**).
- **Changed during review:** no `whenStable()` in the tests (it waits for the open request of the loading tests); the emails hold none of the searched texts; `chosen` checked with `toMatchObject` (extra fields allowed); Choose {name} may read `GET /api/customers/{id}`; the empty list answers `archivedCount: 0`; the error test covers no signal and a server error; the New customer sheet also closes on Escape; the "‹ New job" test after Cancel checks every value; the fixture is in the document so CSS hiding counts; the title under the sheet is not checked.
- **Pinned from the 3.2-T2a layouts, beyond the card:** a row shows the phone that matched the search, else the first (4.5), and no Address in place of the phone; the duplicate banner has **Choose {name}** and **Save anyway**, no **Open existing customer**; **Choose {name}** asks no "Discard changes?" (still a question in section 7).
- **Deferred** to `deferred-work.md`: formatting-only searches, a failed Save in this flow, Choose {name} for a Customer not in the list, a second opening, one `app-choose-customer` after the merge with 3.1, the all-archived empty state. **Changed after the BA decisions of 25 Nov:** the all-archived empty state is decided and tested.
- **PR size:** 5 files, +1238 lines (the spec 1046, this note, two stubs, `deferred-work.md`).
- **Actual:** about 45 min (2026-11-25, 11:55–12:40), including the wait at stop 1; the estimate was 2.75 h.
