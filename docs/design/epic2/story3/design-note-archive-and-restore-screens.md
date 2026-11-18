# Design Note: 2.3-T3. Add Archive customer, the Archived list and Restore
**Task:** [2.3-T3 Add Archive customer, the Archived list and Restore](https://github.com/Reenbit/camp-2026-mmartsinko/issues/124) (Story 2.3: "Delete a Customer", which becomes Archive and Restore per the client decision D6 of 12 Nov)  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-18

## 1. What this touches
**Client only.** This task builds the screens that the 2.3-T1 note designed. It follows that note's flows, texts and mock-ups (`layouts/archive/`, `layouts/customers/customers_list_360.png`, `customers_list_archived_360.png`). The server is done: `POST /api/customers/{id}/archive` and `/restore` come from 2.3-T2, and `?archived=true` and `archivedCount` from 2.3-T5. The generated client already has `archiveCustomer`, `restoreCustomer`, `listCustomers(archived?)` and `archivedAt`, so the server, `openapi.json` and the generated client don't change.

- **Confirm dialog** (`shared/ui/confirm-dialog/`, new): the shared component that DESIGN.md describes but nobody has built yet. It has a title, one sentence, the action on top and **Keep it** under it, over a scrim.
- **Customer form** (`customer-form`): adds **Archive customer** at the end of the Edit sheet, its confirm dialog, the request and its failure banners, and a new `archived` output.
- **Customer service** (`customer.service.ts`): adds `archive(id)` and `restore(id)`, mapped through the existing `toCustomerError`.
- **Customer card** (`customer-page`): sends the Provider to the list after an archive. For an archived Customer it shows a read-only card with no **Edit** and the banner "This customer is archived." with **Restore**.
- **Customers list** (`customers-page`): adds the **Archived (N)** link on the right of the counter row and the "All your customers are archived." state.
- **Archived customers** (`archived-customers-page/`, new) at `/customers/archived`: search, counter, rows with **Restore**, the note under the list, and the states.
- **Search rules** (`customer-search.ts`): the counter text can name archived Customers ("3 archived customers").
- **Smaller changes:** the `archive` icon in `shared/ui/icon/`, and the route in `customers.routes.ts`. The screen header doesn't change: the Notifications bell stays on the new screens (decision E).

**Not in this task:** Delete customer (there is none, D6), the Epic 4 rule for copying an Estimate, archived matches in the main search, and the Customer picker.

## 2. Data flow

### Archive (Edit sheet)
1. The Provider opens a Customer card and taps **Edit**. At the end of the sheet's body, under Notes and a divider, there is a secondary button with the `archive` icon: **Archive customer** (`archive_button_360.png`). It shows only in Edit, never in New.
2. A tap opens the confirm dialog inside the sheet (`archive_confirm_360.png`): "Archive Linda Carter?", "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers.", **Archive customer** (primary) and **Keep it** (secondary). When the sheet has unsaved changes, the sentence ends with "Changes you haven't saved will be lost." (agreed with the developer on 2026-11-18). Focus goes to **Keep it**, and everything behind the dialog is inert while it is open.
3. **Keep it**, Esc or a tap on the scrim closes the dialog. Focus returns to **Archive customer**, and nothing typed is lost.
4. **Archive customer** shows a spinner and sends `archiveCustomer(id)` through `CustomerService` (one request at a time, as Save works). The form's fields are read-only while it runs.
5. **Success:** the form emits `archived` with the answer. The card shows the toast **"Linda Carter archived."** and navigates to `/customers` with `replaceUrl`, so browser Back doesn't come back to the card. The list loads again, without the Customer, and the link shows N + 1. Anything typed and not saved is dropped on purpose.
6. **Failure:** the dialog closes and the sheet stays with what was typed. The form's top banner shows:
   - no connection or `5xx`: "Couldn't save. Check your signal and try again." with **Try again**, which repeats the archive (not Save);
   - `409 resource.changed_elsewhere`: the existing warning with **Reload**;
   - `404`: "This customer no longer exists."

### The "Archived (N)" link and the all-archived state (Customers list)
1. `archivedCount` comes from the list answer the page already loads. Once the list has loaded, the counter row shows a link on the right with the `archive` icon, **"Archived (3)"**, which opens `/customers/archived`. Its tap target is at least 48 px. With no archived Customers the link still shows, as **"Archived (0)"**, and opens the empty Archived screen (agreed with the developer on 2026-11-18, instead of 2.3-T1's "hidden at 0"). When the list fails to load, the link shows a plain **"Archived"** with no count next to **Refresh**, because the count is unknown (agreed with the developer on 2026-11-18). While the list loads, there is no link.
2. No active Customers with `archivedCount > 0`: the empty state says **"All your customers are archived."**, with no second line. The counter row shows "0 customers" and the link, and **New customer** stays in the sticky bar. With both counts at 0, the page shows the existing "No customers yet" state.

### Archived customers screen (`/customers/archived`)
1. The route (`title: 'Archived customers'`) comes before `:id`. It is below the Customers tab, so the header shows ← Back, the title and the bell, as every screen below a tab does.
2. The page loads `listCustomers(true)` with `rxResource`, the same way the list page does, and ignores `archivedCount`.
3. The **"Search archived customers"** field, with the placeholder "Name or phone", filters the rows in the browser as the Provider types. It uses `searchCustomers`, the same rules as the main list.
4. **The counter:** "3 archived customers" or "1 archived customer". While searching it shows "2 customers found" or "1 customer found".
5. **The rows** are A–Z and look like the main list rows, with the name and the meta line. In place of the chevron, each row has its own **Restore** text button with a 48 px target. A tap on the rest of the row opens `/customers/{id}`, the archived card, and Back returns here.
6. **Under the list,** with the `archive` icon: "Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again."
7. **States:**
   - loading: skeleton rows after 300 ms;
   - error: "Couldn't load. Check your signal and try again." with **Try again**;
   - empty: "No archived customers." and "When you archive a customer, they show up here. You can restore them anytime.";
   - no match: "No archived customer called 'Lin'.", with no Add button.

### Restore
1. **A row's Restore:** a spinner shows on that button, and the other **Restore** buttons are disabled until the answer comes (one request at a time). The page sends `restoreCustomer(id)`.
   - **Success:** the row is removed from the loaded list, with no reload, so the counter goes down by one. The toast says **"Linda Carter restored."** The Provider stays on the screen, and the last restore shows the empty state.
   - **No connection or `5xx`:** the row stays. A danger banner at the top shows "Couldn't save. Check your signal and try again." with **Try again**, which repeats the same restore.
   - **`404` or `409`:** the list loads again.
2. **The archived card's Restore:** the card shows the neutral banner with the `archive` icon, "This customer is archived.", and **Restore** (`archived_card_360.png`). There is no **Edit** in the header, so the bell shows in its place, as on any screen without an action.
   - **Success:** the card takes the answer (`customer.set`), the banner goes away, **Edit** comes back, and the same toast shows.
   - **No connection or `5xx`:** a danger banner above it shows "Couldn't save. Check your signal and try again." with **Try again**.
   - **`409`:** the card loads again.
   - **`404`:** the existing "This customer no longer exists." state.
3. Restore has no confirm dialog, because nothing is lost.

## 3. Alternatives

### A. The confirm dialog
#### Option A: a shared `app-confirm-dialog` in `shared/ui/`, built like `Sheet`
- **Pros:**
  - DESIGN.md describes one shared component. Epic 4 and 5 need the same dialog for cancelling an Estimate and voiding an Invoice, so it is built once.
  - It is our own `role="alertdialog"` with a scrim, a focus trap, Esc and focus return, like `Sheet`, so it behaves the same way and is tested the same way in jsdom.
- **Cons:**
  - It shows inside the open sheet. It has to stop its own Tab and Esc from reaching the sheet's handlers, and it has to stay inside the sheet's element so the sheet's `focusin` guard doesn't pull focus back.
#### Option B: an inline question in the sheet footer, like "Discard changes?"
- **Pros:**
  - No new component.
- **Cons:**
  - It is not the agreed mock-up, and the dialog text doesn't fit in the footer at 360 px.
#### Option C: the native `<dialog>` with `showModal()`
- **Pros:**
  - The browser handles the focus trap, Esc and the top layer.
- **Cons:**
  - jsdom has no real `showModal`, so the tests would need a stub. It would also be a second modal approach next to `Sheet`.

### B. Who sends the archive request
#### Option A: the form (the button and the dialog are there); the card handles `archived`
- **Pros:**
  - The form already owns `CustomerService` and its "one request at a time" rule, its `busy` state and its banners. A failed archive keeps the sheet open with what was typed, as 2.3-T1 asks.
- **Cons:**
  - The form gets one more output and one more banner action.
#### Option B: the form only emits `archiveRequested`; the card shows the dialog and sends it
- **Cons:**
  - The card would need the form's banner and busy state to show a failure inside the sheet.

### C. The Archived customers screen
#### Option A: its own page, reusing `customer-search.ts` and the row styles
- **Pros:**
  - The list page keeps its `?q=`, no-match **Add**, sticky bar and link logic without `if (archived)` branches. The archived page is small: a list, Restore and the states.
- **Cons:**
  - Some template and style is repeated. The shared row styles go into one SCSS partial in the feature.
#### Option B: one page with a mode from route data
- **Cons:**
  - Most of the list page's behaviour (`?q=`, Add, the sticky bar, the link) has to be switched off in archived mode, so both screens become harder to change.

### D. The search text on the Archived screen
#### Option A: kept only in the page (a signal)
- **Pros:**
  - Nothing to build. The archived list is short, and a Provider rarely searches it.
- **Cons:**
  - ← Back from an archived card clears the search.
#### Option B: kept in the URL as `?q=`, like the main list
- **Pros:**
  - The same behaviour as the main list after Back.
- **Cons:**
  - The URL write with its 300 ms delay and the tap before it would need to be taken out of `CustomersPage` into a shared helper, with tests. About +0.75 h.

### E. The bell on the Archived screen and the archived card
#### Option A: `ScreenHeaderService.set` gets an option to hide the bell
- **Pros:**
  - It matches both mock-ups and 2.3-T1 ("No bell"). It's a small change in a service the card already uses.
- **Cons:**
  - It touches the shared header and its tests.
#### Option B: keep the bell
- **Pros:**
  - No header change, and the same header as every other screen below a tab.
- **Cons:**
  - It differs from the agreed mock-ups.

### F. The list after a Restore on the Archived screen
#### Option A: remove the row from the loaded list
- **Pros:**
  - The row goes away at once, the counter follows, and there is no flash of skeleton rows.
- **Cons:**
  - A change on another device shows only on the next visit.
#### Option B: load the list again
- **Cons:**
  - It is one more request per tap, and the loading state flickers while the Provider restores several Customers.

## 4. Chosen approach and why
1. **A. Option A: a shared `app-confirm-dialog`.**  
   **Reason:** it is the agreed design, and later epics reuse it. Building it like `Sheet` keeps one modal approach and testable focus behaviour.
2. **B. Option A: the form sends the archive.**  
   **Reason:** the failure handling 2.3-T1 asks for (the sheet stays, the banner, **Try again**) is the form's existing machinery.
3. **C. Option A: a separate Archived page.**  
   **Reason:** the two screens share the search rules and the row look, not the behaviour around them.
4. **D. Option A: the archived search is not kept in the URL.**  
   **Reason:** it is a short, rarely searched list, so the saved time is worth more. It can come later with a shared helper.
5. **E. Option B: keep the bell.**  
   **Reason:** agreed with the developer: the header stays the same on every screen, and the shared header isn't touched. The mock-ups without the bell are not followed here.
6. **F. Option A: remove the restored row locally.**  
   **Reason:** it gives the quickest feedback with no flicker. The list loads again on every visit.

**The base branch:** `feature/2.3-archive-customer`, which already has 2.3-T2, 2.3-T4 and 2.3-T5.

## 5. Risks and impact
1. **The epics still say Delete.** `epics.md` keeps Story 2.3 as "Delete a Customer", and question 1 of the 2.3-T1 note is not answered yet. This task builds archive with no delete, as D6 and the issue ask (question 1 below).
2. **A dialog inside the sheet.** The sheet listens to `keydown` on its host and pulls focus back with `document:focusin`. The dialog must render inside the sheet's element and stop its own Tab and Esc. Otherwise Esc would ask "Discard changes?", or Tab would leave the dialog. Tests cover Esc and Tab in the dialog with the sheet open.
3. **The existing card, list and form.** **Edit**, Save, the conflict and duplicate banners, `?q=`, no match and the empty state must keep working. Their tests stay, and the new outputs, inputs and options are optional with today's defaults.
4. **Route order.** `archived` must come before `:id`, or `/customers/archived` opens a card with the id "archived" and shows "This customer no longer exists." A routing test covers it.
5. **Stale data.** A restore on another device shows on the next visit. Archive navigates to the list, which loads again, so the link count is fresh.
6. **Editing an archived Customer through an old Edit sheet.** A sheet open on another device during the archive gets the existing `409` on Save. After **Reload**, the form shows the archived Customer, and Save still works (2.3-T2 doesn't block `PUT`). It is rare, and it is the server rule agreed in 2.3-T2.
7. **Personal data.** The toasts and the dialog title name the Customer on the Provider's own screen only. Nothing is logged.
8. **Size.** It is about 550 lines of code and 600 of tests, under the 1,000-line limit for code. If it grows, the confirm dialog can go into its own PR.

**Tests** (the happy path plus one or two edge cases for each behaviour):
- **Confirm dialog:** the title and text, the action and **Keep it**, focus on open and on close, Esc and the scrim, the Tab trap, and the busy action.
- **Form:** **Archive customer** only in Edit; the dialog opens and **Keep it** keeps what was typed; archive emits `archived`; the network failure banner with **Try again** repeats the archive; the `409` and `404` banners; the button is disabled while Save runs.
- **Card:** after an archive, the toast and `/customers` with `replaceUrl`. An archived card has the banner and no **Edit**. Restore success brings **Edit** back and shows the toast. Restore failure shows the banner with **Try again**.
- **List:** the link with its count, "Archived (0)" at 0, a plain "Archived" on a failed load, no link while loading, and the all-archived state.
- **Archived page:** the rows from `listCustomers(true)`, search and the counter texts, a row link to the card, a Restore that removes the row and shows the toast, a failure banner with **Try again**, a `404` that reloads, the empty, no-match, loading and error states, and the note under the list.
- **Routing:** `/customers/archived` opens the Archived page with ← Back.

## 6. Technologies
Nothing new. The task uses Angular 22.2.4 (signals, `rxResource`, the router, signal forms in the existing form), TypeScript 6.0.3, and the NSwag 14.7.1 client (`archiveCustomer`, `restoreCustomer`, `listCustomers(archived)`). It reuses the shared `sheet`, `banner`, `toast`, `screen-state`, `skeleton`, `spinner`, `sticky-action-bar` and `icon` components, with the new `confirm-dialog` added next to them. Tests use Vitest 5.0.5 and jsdom 30.1.3.

## 7. Questions for the BA/QA intern
- **Requirements:** Story 2.3 in `epics.md` still says Delete customer, and question 1 of the 2.3-T1 note is still open. This task builds archive and restore with no Delete customer, as D6 and the issue ask. Please confirm that QA tests archive, and update `epics.md` and EXPERIENCE.md (section 9 of the 2.3-T1 note).
- **Acceptance criteria:** the Archived screen keeps no search after ← Back from an archived card (decision D), unlike the main list. Is that acceptable for the MVP?
- **Testing:** the restore failure text on the card and the Archived screen is the shared "Couldn't save. Check your signal and try again." text with **Try again**, as 2.3-T1 gives for the row. Please confirm it for the card too.

## 8. Estimate
**About 5.25 hours.**

- confirm dialog with its tests: 1 h;
- Archive in the form, the service and the card (landing, toast, failures) with tests: 1.25 h;
- the archived card: banner, Restore, no Edit, with tests: 0.5 h;
- the Archived (N) link and the all-archived state with tests: 0.5 h;
- the Archived customers page, route and tests: 1.5 h;
- checks and the manual check at 360 and 1024 px: 0.5 h.


