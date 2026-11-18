# Design Note: 2.3-T1. Design Archive customer, the Archived list and Restore
**Task:** [2.3-T1 Design Archive customer, the Archived list and Restore](https://github.com/Reenbit/camp-2026-mmartsinko/issues/122) (Story 2.3: "Delete a Customer", which becomes Archive and Restore per the client decision of 12 Nov)  
**Author:** Roman Melnychuk  
**Date:** 2026-11-17

## 1. What this touches
**Design only, no code.** Every state below reuses a component that DESIGN.md already describes (confirm dialog, toast, list row, banner, empty state, search field). The result is this note, three mock-ups and the proposed EXPERIENCE.md text in section 9, which goes to the BA. Building it is 2.3-T2 (server, Andriy) and 2.3-T3 (client).

**Mock-ups** (360 px, made in Claude Design, group "Customers · archive"):
- [archive_button_360.png](../../../../layouts/archive/archive_button_360.png): the Edit customer sheet scrolled to the end, with **Archive customer** under Notes;
- [archive_confirm_360.png](../../../../layouts/archive/archive_confirm_360.png): the confirm dialog over the sheet;
- [archived_card_360.png](../../../../layouts/archive/archived_card_360.png): the archived Customer card with the banner and **Restore**.

The Customers list and the Archived customers screen are drawn by Nazarii in PR #132 (not on this branch): `customers_list_360.png` (the list with the "Archived (3)" link) and `customers_list_archived_360.png` (the Archived customers screen). This note follows those two layouts, agreed by the team.

In scope:
- **Archive customer** in the Edit customer sheet, its confirm dialog, where the Provider lands and the toast.
- The **"Archived (N)" link** on the Customers list (agreed on 17 Nov with the BA instead of the Active / Archived switch of slide 9) and the **Archived customers** screen it opens: the search, the counter, the list, the row, the note under the list, the empty state.
- **Restore**: on the archived row and on the archived card.
- Archived Customers elsewhere: list search, the duplicate phone check, an archived card opened by its link, and the Epic 4 rule for copying an Estimate (recorded only).
- The **server contract** for 2.3-T2, agreed on 2026-11-17 with Andriy (who builds it) and Nazarii (who builds the list in 2.2).

**There is no Delete customer anywhere** (client decision D6 of 12 Nov: "We do not need to delete"; the issue). Customers are never deleted, as 2.1-T2 already designed (no `DELETE` endpoint).

Sources: `epics.md` Story 2.3 and FR15, FR26; EXPERIENCE.md (the Customers list and Customer card rows, Confirm dialog, Toast, Banner, shared state rules); DESIGN.md (confirm dialog, toast, list row, segmented control, buttons); `#3_Decisions_meeting_2026.11.12.md` D6 and the transcript at 00:26:13; the 2.1-T1, 2.1-T2 and 2.1-T3 design notes and the duplicate check code of PR #131.

## 2. Data flow

### Archive
1. The Provider opens a Customer card, taps **Edit**. At the end of the Edit customer sheet's scrolling body, under Notes and apart from the fields, there is a secondary button with the archive icon: **Archive customer**. It is not in the sticky footer (that stays **Cancel** / **Save**) and not in the New customer sheet.
2. Tapping it opens the confirm dialog on top of the sheet:
   - Title: **"Archive Linda Carter?"**
   - Text: "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers."
   - Buttons: **Archive customer** (primary, not danger: nothing is lost and it can be undone) on top, **Keep it** (secondary) under it.
3. **Keep it**, Esc or the scrim close the dialog and the sheet stays as it was.
4. **Archive customer** shows a spinner on the button and sends `POST /api/customers/{id}/archive`. Anything typed in the sheet and not saved is dropped: the Provider has chosen to put this Customer away.
5. Success: the dialog, the sheet and the card close, the Provider lands on the **Customers list** (whatever screen they came from), the Customer is no longer in it, the "Archived (N)" link shows N + 1, and the toast says **"Linda Carter archived."**
6. Failure: the dialog closes, the sheet stays with what was typed, and the shared banner "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again** shows (Try again repeats the archive). `409 resource.changed_elsewhere` (a lost race, rare) shows the shared "This was changed on another device. Reload to see the latest." with **Reload**. `404` shows the card's existing state "This customer no longer exists." with **Back to Customers**.

### The "Archived (N)" link and the Archived customers screen
1. The Customers list (2.2) shows the count on the left ("9 customers", active Customers only) and on the right a text link with the archive icon, **"Archived (3)"**, with a 48 px tap target. The number comes from `archivedCount` in the list answer. With no archived Customers the link is hidden.
2. The link opens **Archived customers** (`/customers/archived`; layout `customers_list_archived_360.png` of PR #132): the header has **Back** (to the Customers list) and the title "Archived customers". No bell, no sticky action bar.
3. Under the header, the search field **"Search archived customers"**: the same search as the main list on the phone (filters as you type), over archived Customers only, the client filters the rows of `GET /api/customers?archived=true` in the browser, like the main list.
4. Above the list, the counter, which works like the main list's: **"3 archived customers"** (singular "1 archived customer"), and while searching the number of matches, **"2 customers found"** (singular "1 customer found"). It counts the rows of the answer, not `archivedCount`. After a Restore it goes down by one.
5. The list is every archived Customer, A–Z by name, from `GET /api/customers?archived=true`. Each row is the normal list row (at least 64 px, name in body-strong, meta line with the first phone or, without a phone, the first Address), but instead of the chevron it has a secondary button **Restore** on the right (48 px target, its own tap area). Tapping the rest of the row opens the archived card.
6. Under the list, a note with the archive icon: **"Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again."**
7. States: skeleton rows after 300 ms; "Couldn't load. Check your signal and try again." with **Try again**; empty: **"No archived customers."** and under it "When you archive a customer, they show up here. You can restore them anytime." with no button; no match for the search: **"No archived customer called 'Lin'."** with no Add button (a new Customer is added from the main list).

### Restore
1. **On the Archived screen:** **Restore** on a row shows a spinner on that button and sends `POST /api/customers/{id}/restore`. Success: the row disappears, the toast says **"Linda Carter restored."**, and the Provider stays on the Archived screen (they may restore several). Restoring the last one shows the empty state. Failure: the row stays and the danger banner "Couldn't save. Check your signal and try again." with **Try again** shows at the top of the screen. `409 resource.changed_elsewhere` reloads the Archived list.
2. **On the archived card:** see "Archived card" below. **Restore** in its banner does the same request. Success: the banner goes away, the card becomes a normal card (Edit is back), and the same toast shows. The Provider stays on the card.
3. No confirm dialog: restoring loses nothing and is undone by archiving again.

### Archived Customers elsewhere
- **List and search (2.2):** the Customers list and its search show active Customers only. "No one called 'Lin'. Add 'Lin' as a new customer?" can therefore appear while an archived Lin exists; the duplicate phone check below catches the usual case.
- **All Customers archived:** the list has no rows but the link shows "Archived (N)". The 2.2 empty text "No customers yet. Add your first customer." would be wrong, so the list shows **"All your customers are archived."** with **New customer** in the sticky bar.
- **Duplicate phone check (2.1-T3):** it looks at **every** Customer of the Provider, archived included, so re-adding an archived Customer is caught. The `409 customer.duplicate_phone` answer and the banner of PR #131 stay exactly as they are ("Linda Carter already has this phone number." with **Open existing customer** and **Save anyway**). **Open existing customer** opens the archived card, whose banner "This customer is archived." with **Restore** tells the Provider the rest.
- **Archived card, opened by its link** (`/customers/{id}` from the duplicate banner, browser history, and later from a Document): the card loads as usual (the read endpoint returns archived Customers too). It is read-only: no **Edit**, and no sticky action bar (no New Estimate or Invoice later either). Under the header, a neutral banner with the archive icon says **"This customer is archived."** with one action, **Restore**. Phone links and maps links still work: the Provider may still need to call them.
- **Customer picker (Epic 4 and 5):** uses the active list, so archived Customers can't be picked. Restore first.

### Epic 4 rule (recorded only)
Copying an Estimate whose Customer is archived creates the copy with an empty Customer field, not pre-filled with the archived Customer's data (FR26; D6). The Provider picks a Customer in the picker, which lists active Customers only. The copy endpoint of Epic 4 checks `ArchivedAt`; nothing is built for it here.

### Server contract for 2.3-T2 (agreed with Andriy (endpoints) and Nazarii (list shape) on 2026-11-17)

**Data:** migration `AddCustomerArchivedAt` adds `Customers.ArchivedAt` `datetimeoffset` null (UTC, null means active). No backfill. No new index: one Provider has hundreds of Customers at most, and 2.2-T2's `(ProviderId, Name)` index still serves the active list.

**Domain:** `Customer.Archive(utcNow)` sets `ArchivedAt` and raises `Version` by 1; `Customer.Restore()` clears it and raises `Version` by 1. Calling either when the Customer is already in that state changes nothing (no new version).

**Endpoints** (both with no body, answering `200` with the full `CustomerResponse` and `Cache-Control: no-store`):

| Endpoint | Steps | Codes |
|---|---|---|
| `POST /api/customers/{id}/archive` | Load through the isolation filter (unknown or another Provider's id: `404`), `Archive`, save | `200`, `401`, `404 resource.not_found`, `409 resource.changed_elsewhere` (lost race only) |
| `POST /api/customers/{id}/restore` | The same with `Restore` | `200`, `401`, `404 resource.not_found`, `409 resource.changed_elsewhere` (lost race only) |

- **No `version` in the request.** Archive and Restore only flip one state and never overwrite a field, so there is no stale-version check. Repeating one is harmless (double tap, two devices) and answers `200` with the card as it is. They **do** raise `version`, so an Edit sheet open on another device gets the existing `409 resource.changed_elsewhere` on its next `PUT` and reloads to see the archived card.
- If the database save loses a race (another save changed the row between the load and the save, so `WHERE Version = @read` matches no row and EF Core throws `DbUpdateConcurrencyException`), the answer is the existing `409 resource.changed_elsewhere`, handled in `CustomerRepository` exactly as for `PUT`. No retry.
- **No new error codes.** `PUT` on an archived Customer is not blocked on the server (the client hides Edit), which keeps 2.1-T2 unchanged.

**Changes to existing answers:**
- `CustomerResponse` gets `archivedAt` (`string` date-time or null). `GET /api/customers/{id}` returns archived Customers too.
- `409 customer.duplicate_phone` of PR #131 is unchanged. Its lookup keeps going through `dbContext.Customers` with the isolation filter and **without** any archive filter, so it finds archived Customers with no code change.

**List (the list is built in 2.2-T2; `archived` and `archivedCount` are added on top of it in 2.3-T2):** `GET /api/customers?archived=false|true` (default `false`), with no search parameter: search runs in the browser (PR #136). The answer is an object, not a bare array: `{ items: [...], archivedCount }`. `archivedCount` is the number of the Provider's archived Customers, not affected by `archived`, so every list answer can draw the link. The archived list answers in the same shape (A–Z), and the client ignores `archivedCount` there.

**Isolation:** unchanged. Archive is an explicit `Where(c => c.ArchivedAt == null)` in the list query only, not a global query filter (decision B below).

## 3. Alternatives

### A. Where Archive customer is
#### Option A: a secondary button at the end of the Edit sheet
- **Pros:**
  - Matches Story 2.3 ("in edit mode") and the 2.1-T1 note, which left room for it there.
  - Hard to tap by mistake, and it keeps the read-only card for on-site work.
- **Cons:**
  - Two taps to reach (Edit, then Archive).
#### Option B: a "More actions" sheet on the card
- **Pros:**
  - The pattern EXPERIENCE.md uses for less common actions on Jobs and Documents.
- **Cons:**
  - A new button and sheet on the card for one action; more to build now.
#### Option C: swipe on a list row
- **Cons:**
  - EXPERIENCE.md bans swipe-to-delete, and swipe is hard to find for a user around 60.

### B. How the server hides archived Customers
#### Option A: an explicit `ArchivedAt == null` in the list query only
- **Pros:**
  - Every other read (card by id, duplicate check, later Documents and Payments of an archived Customer) sees the Customer without remembering to switch anything off.
- **Cons:**
  - A new list-like query (the Epic 4 picker) has to add the condition itself. It will reuse the list query, so this is one place.
#### Option B: a second named query filter, as the 2.1-T2 note suggested
- **Pros:**
  - Hidden everywhere by default.
- **Cons:**
  - The card by link, the duplicate check and every Document of an archived Customer must call `IgnoreQueryFilters(["Archive"])`. Forgetting it breaks sent Invoices and payments silently, which is the opposite of what D6 asks. Getting the names wrong could also switch off `ProviderIsolation`.

### C. `version` on Archive and Restore
#### Option A: no `version`, idempotent, but raise `version`
- **Pros:**
  - No false "changed on another device" for an action that overwrites nothing; a double tap is harmless; other open Edit sheets still get `409` through `version`.
- **Cons:**
  - Archive on one device and Restore on another: the last tap wins. Both are deliberate taps, so that is the expected result.
  - Two saves at the same moment still meet the `Version` token: the loser gets the existing `409 resource.changed_elsewhere` (no retry), so the client must handle that answer here too.
#### Option B: `version` in the body and `409` when it is stale
- **Pros:**
  - The same shape as `PUT`.
- **Cons:**
  - An archive after a phone was edited on another device fails and asks for a reload, for no real conflict. One more error path in the dialog.

### D. Where `archivedCount` comes from
#### Option A: in every list answer
- **Pros:**
  - One request draws the list and the link; it stays right after archive and restore with no extra call.
- **Cons:**
  - The list answer must be an object, which 2.2-T2 has to agree to before it is built.
#### Option B: a separate `GET /api/customers/archived-count`
- **Pros:**
  - 2.2's list can stay a bare array.
- **Cons:**
  - Two requests on every visit to the tab, and two loading and error states for one screen.

### E. Where Restore is
#### Option A: both the archived row and the archived card
- **Pros:**
  - One tap on the Archived screen; and a Customer opened from the duplicate banner can be restored where the Provider is.
- **Cons:**
  - Two places to build, but they call the same endpoint and show the same toast.
#### Option B: only the row
- **Cons:**
  - From the duplicate banner the Provider would land on an archived card with no way back except through the Customers tab.
#### Option C: only the card
- **Cons:**
  - Two taps and a screen change per Customer on the Archived screen.

### F. The "Archived (N)" link with no archived Customers
#### Option A: hidden
- **Pros:**
  - Takes no space for the many Providers who never archive; nothing to see behind it.
#### Option B: "Archived (0)" always shown
- **Pros:**
  - The Provider learns where archived Customers go.
- **Cons:**
  - A link that always leads to an empty screen.

## 4. Chosen approach and why
1. **A. Option A, Archive at the end of the Edit sheet.**  
   **Reason:** it is where Story 2.3 and 2.1-T1 put it, needs no new component (the confirm dialog comes with the 2.1-T3 sheet work), and keeps a rare action out of the card the Provider uses on site.
2. **B. Option A, an explicit filter in the list query only.**  
   **Reason:** D6 says the archived Customer's Documents, Payments and links must keep working. Hiding archived Customers only where the client asked (list and search) cannot break those reads, and the duplicate check of PR #131 finds archived Customers with no change to its code or its `409` answer.
3. **C. Option A, idempotent archive and restore without `version`.**  
   **Reason:** simplest for the user (no reload for nothing) and for the server (no new error), while `version` still protects real edits. A lost race answers the existing `409 resource.changed_elsewhere` rather than retrying: it reuses the `PUT` handling in `CustomerRepository` as it is, and a retry loop would be new code for a case that almost never happens.
4. **D. Option A, `archivedCount` in the list answer.**  
   **Reason:** one request per screen. The list shape `{ items, archivedCount }` is agreed with Nazarii on 2026-11-17, before 2.2-T2 is built.
5. **E. Option A, Restore on the row and on the card.**  
   **Reason:** the card banner is needed anyway, because the duplicate banner can open an archived card; the row button keeps restoring to one tap.
6. **F. Option A, the link is hidden at 0.**  
   **Reason:** the agreed goal of the link is to take little space for a rarely used function.

**Texts** (proposed here, to be agreed with the client through the BA):

| Where | Text |
|---|---|
| Edit sheet button | **Archive customer** |
| Confirm dialog title | "Archive Linda Carter?" |
| Confirm dialog text | "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers." |
| Confirm dialog buttons | **Archive customer** / **Keep it** |
| Toast after archive | "Linda Carter archived." |
| Link on the Customers list | "Archived (3)" |
| Archived screen title | "Archived customers" |
| Archived screen search | "Search archived customers" |
| Archived screen counter | "3 archived customers" / "1 archived customer" |
| Archived screen counter while searching | "2 customers found" / "1 customer found" |
| Archived screen, no match for the search | "No archived customer called 'Lin'." (no Add button) |
| Row button | **Restore** |
| Note under the Archived list | "Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again." |
| Archived empty state | "No archived customers." / "When you archive a customer, they show up here. You can restore them anytime." |
| Archived card banner | Archive icon, "This customer is archived." with **Restore** |
| Toast after restore | "Linda Carter restored." |
| Customers list, all archived | "All your customers are archived." |

**MVP: left out on purpose.**
- **Delete customer**, in any form: the client chose archive (D6).
- **Undo in the toast:** EXPERIENCE.md says a toast never carries an action; Restore is one tap away on the Archived screen.
- **Archived matches in the main search** (for example a greyed "Lin (archived)" row): the duplicate phone check covers the common case of re-adding someone.
- **Editing an archived Customer:** restore first. The server does not block `PUT`, so this can be opened later with a client change only.
- **The archive date on screen:** stored as `ArchivedAt`, not shown.
- **Bulk archive or restore, automatic archiving of old Customers:** not asked for.
- **The Epic 5 sentence about Documents** ("Their documents and links keep working") in the dialog: true only once Documents exist; added in Epic 5.

## 5. Risks and impact
1. **The epics still say Delete.** `epics.md` (13 Nov) keeps Story 2.3 as "Delete a Customer" with a confirm "This can't be undone." and archive only from Epic 5. This note follows D6 and the issue (archive, no delete). Until the BA updates `epics.md` and EXPERIENCE.md (question 1), QA could test the old text.
2. **The list shape (2.2-T2).** If 2.2-T2 ships the list as a bare array, `archivedCount` needs a second change to the list endpoint and the generated client. The shape `{ items, archivedCount }` is agreed with Nazarii on 2026-11-17, before 2.2-T2 is built.
3. **Hidden archived Customers reappearing or disappearing.** A future query that lists Customers but skips the `ArchivedAt == null` condition shows archived ones; a future query that adds it by mistake hides Documents' Customers. Tests: the list hides archived, the card by id, the duplicate check and (later) Documents still find them.
4. **Duplicate banner names an archived Customer without saying so.** The `409` of PR #131 stays as it is, so the form cannot tell that the match is archived; the Provider learns it from the card's banner after **Open existing customer**. If the BA wants it said in the form, `duplicate` would need a new field later. The check must not get an archive filter (risk 3).
5. **Unsaved changes dropped by Archive.** Typed but unsaved edits are lost when the Provider archives from the sheet. This is intended and the dialog is the confirmation; QA should not file it as a bug.
6. **Isolation.** Archive and restore load through the `ProviderIsolation` filter, so another Provider's id gives the same `404` as a missing one. API tests cover it on both endpoints.
7. **Count drift.** `archivedCount` is read on every list load, and the client refreshes the list after archive and restore, so the link never shows a stale number for long.
8. **Personal data.** The toasts name the Customer on the Provider's own screen only; the handlers log ids only, as in 2.1-T2.
9. **Lost race on archive or restore.** Two saves of the same card at the same moment: the second gets `409 resource.changed_elsewhere` and the client shows the shared "This was changed on another device. Reload to see the latest." with **Reload**. Rare, and the same handling as `PUT`.

**Tests for 2.3-T2 and T3** (for the build tasks): Domain archive and restore, version and idempotency; handlers (found, not found, already archived, a lost race gives changed elsewhere); container tests (migration, list filter, `archivedCount`, duplicate check finds an archived Customer, the race); API (`200`, `401`, `404` for another Provider's id, `409 resource.changed_elsewhere` on a lost race, `archivedAt` in the card); client (dialog, landing, toasts, the link hidden at 0, the Archived screen states, Restore on row and card, the read-only archived card, the all-archived list text).

## 6. Technologies
Nothing new. The build uses what the project already has: .NET 10 and ASP.NET Core 10, EF Core 10 (a nullable column, a migration, the `Version` concurrency token), SQL Server 2022, NSwag 14, Angular 22 with the shared sheet, banner, toast, icon and skeleton components; xUnit, NSubstitute, Testcontainers and Vitest for tests. The archive icon is added to the shared icon set if it is not there.

## 7. Questions for the BA/QA intern
1. **Delete or archive in Story 2.3.** The client chose archive with reactivation and no delete (D6, 12 Nov), but `epics.md` of 13 Nov keeps Delete customer in Story 2.3 and archive only from Epic 5. This note designs archive and restore now, with no Delete customer anywhere. Will `epics.md` and EXPERIENCE.md be updated to that (section 9 has the proposed EXPERIENCE.md text), so QA tests archive and not delete? This blocks 2.3-T3.

## 8. Estimate
**1.5 hours** (Roman's estimate).

| Task | Estimate | Actual | Similar to this task in |
|---|---|---|---|
| 1.8-T2 design of the Tax and time zone screen | 1.5 h | about 1 h | A design note with screen states, texts and a server contract, no mock-up |

This task has more ground than 1.8-T2: three places (the Edit sheet, the Archived screen, the archived card), the cross-checks with 2.1-T3 and 2.2, and a contract to agree with two developers. With the 1.8-T2 pace, about 1.5 h.

- Reading the epics, decisions, UX documents and the 2.1 notes and PR #131 code: 0.5 h;
- writing the note and the proposed EXPERIENCE.md text: 0.75 h;
- review with Roman and fixes: 0.25 h.

## 9. Proposed EXPERIENCE.md text (for the BA)
Not edited in EXPERIENCE.md; the BA decides the final wording and the id of the new screen.

**Information Architecture, surfaces table, new row after the Customer card:**

| (new id) | Archived customers | "Archived (N)" link on the Customers list | Search, the count, archived Customers A–Z with **Restore**; a row opens the read-only card | FR-15 |

**State Patterns, the Customers list row, replace the content cell and add to the empty cell:**
- Empty: … and, when every Customer is archived: "All your customers are archived." with **New customer**.
- Content: List sorted A–Z by name, active Customers only; each row shows the phone, or the Address if there is no phone; search filters as you type and finds active Customers only, and a matching second phone is shown in the row (FR-12; M12 slide 7). Above the list, the count of active Customers ("9 customers") on the left and the link "Archived (3)" with the archive icon on the right, hidden when nothing is archived (FR-15; team and BA, 17 Nov).

**State Patterns, new row for Archived customers:**

| Archived customers | "No archived customers." / "When you archive a customer, they show up here. You can restore them anytime." | Skeleton rows | "Couldn't load. Check your signal and try again." and **Try again** | Header with Back and "Archived customers". The search field "Search archived customers" (the same search as the Customers list, archived Customers only) and the count "3 archived customers" ("1 archived customer"), while searching "2 customers found" ("1 customer found"); no match: "No archived customer called 'Lin'." with no Add button. A–Z by name; each row is a list row with **Restore** instead of the chevron. **Restore** brings the Customer back at once, without a confirm: the row disappears, the count goes down by one and the toast says "Linda Carter restored." Under the list, with the archive icon: "Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again." (FR-15; M12 D6) |

**State Patterns, the Customer card row, replace the content cell:**
- Saved. In the card's edit mode, **Archive customer** asks "Archive Linda Carter?" / "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers." with **Archive customer** and **Keep it**. After it, the Customers list opens and the toast says "Linda Carter archived." There is no Delete customer (M12 D6). An archived card opened by its link is read-only, with no Edit and no action bar, and the banner with the archive icon "This customer is archived." with **Restore**; Restore keeps the Provider on the card and shows "Linda Carter restored." The duplicate phone warning also finds archived Customers, with the same text; **Open existing customer** then opens the archived card with its banner. (FR-11, FR-15; M12 D5, D6)

**Key Flows or rules for Epic 4 (FR-26), one line:** copying an Estimate whose Customer is archived leaves the copy's Customer empty; the Customer picker lists active Customers only (M12 D6).
