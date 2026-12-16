# Test run: Epic 2 Customers and My Items, Stories 2.2, 2.4 and 2.5 · 2026-11-23 – 2026-12-14

The QA-1 part of Epic 2: Stories 2.2, 2.4 and 2.5.

## Environment

| Field | Value |
|---|---|
| **Dates** | 2026-11-23 (Story 2.2) · 2026-11-26 (Story 2.4), reruns after BUG-006 on 2026-11-29 and 2026-12-01 · 2026-12-14 (TC-2.4-14 and Story 2.5) |
| **Host** | Staging · build `1.0.0` on 2026-11-23 and 2026-11-26 (from `/api/status`) · build not recorded on 2026-12-14 |
| **iPhone** | iPhone 12 Pro, Safari, region Ukraine: iOS 27.0.1 in November, iOS 27.2.1 in December |
| **Android** | Samsung Galaxy A31, Android 12, Chrome (Incognito tab for 2.4): Stories 2.2 and 2.4. Not run for TC-2.4-14 and Story 2.5 |
| **Accounts** | `qa+0136@[domain]` (2.2) · `qa+mi1@[domain]` (2.4, 2.5; new and empty for TC-2.4-01) · a new account with no items (TC-2.5-10) |
| **Test cases** | [2.2](../../test-cases/epic-2/2.2-customer-list/README.md) · [2.4](../../test-cases/epic-2/2.4-my-items/README.md) · [2.5](../../test-cases/epic-2/2.5-item-picker/README.md) |
| **Run by** | QA-1 |

**Screenshots.** Only for the bugs, in the bug folders under [bugs/epic-2/](../../bugs/epic-2/README.md).

## Results

Passed **32** · Failed **0** · Not run **1** · Total **33**.

- On both phones: **20** (TC-2.2-02…08, TC-2.4-01…13).
- On the iPhone only: **12** (TC-2.2-01, TC-2.4-14, TC-2.5-01…10). By the template a case counts as Passed only on both phones, so these wait for an Android run.
- Not run: TC-2.2-09.

| ID | Title | Status | Bug ID | Phones | Date (2026-) | Note |
|---|---|---|---|---|---|---|
| [TC-2.2-01](../../test-cases/epic-2/2.2-customer-list/TC-2.2-01.md) | An empty Customers list shows "No customers yet" and New customer | Passed | — | iPhone | 11-23 | Android not run: the account already had Customers |
| [TC-2.2-02](../../test-cases/epic-2/2.2-customer-list/TC-2.2-02.md) | The list is sorted A–Z by name, ignoring capital letters | Passed | — | iPhone, Android | 11-23 |  |
| [TC-2.2-03](../../test-cases/epic-2/2.2-customer-list/TC-2.2-03.md) | Each row shows the name, the first phone or the Address (never the email) and a chevron | Passed | — | iPhone, Android | 11-23 |  |
| [TC-2.2-04](../../test-cases/epic-2/2.2-customer-list/TC-2.2-04.md) | Search by part of a name filters the list as you type, from the first character | Passed | — | iPhone, Android | 11-23 |  |
| [TC-2.2-05](../../test-cases/epic-2/2.2-customer-list/TC-2.2-05.md) | Search by a second phone finds the Customer and shows that phone in the row | Passed | — | iPhone, Android | 11-23 |  |
| [TC-2.2-06](../../test-cases/epic-2/2.2-customer-list/TC-2.2-06.md) | A search with no match offers to add the text as a new Customer with Name filled in | Passed | — | iPhone, Android | 11-23 |  |
| [TC-2.2-07](../../test-cases/epic-2/2.2-customer-list/TC-2.2-07.md) | An archived Customer isn't in the list or its search | Passed | — | iPhone, Android | 11-23 | Android: step 1 only |
| [TC-2.2-08](../../test-cases/epic-2/2.2-customer-list/TC-2.2-08.md) | When the list can't load, a plain message with Try again and Refresh shows, and Try again loads the list | Passed | — | iPhone, Android | 11-23 |  |
| [TC-2.2-09](../../test-cases/epic-2/2.2-customer-list/TC-2.2-09.md) | While the list loads, skeleton rows show | Not run | — | — | — | The skeleton can't be seen on a normal phone connection |
| [TC-2.4-01](../../test-cases/epic-2/2.4-my-items/TC-2.4-01.md) | An empty My Items shows "No items yet" and Add new item | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-02](../../test-cases/epic-2/2.4-my-items/TC-2.4-02.md) | A new item is saved and shown in the list in A–Z order | Passed | — | iPhone, Android | 11-26; rerun 11-29, 12-01 | Failed on 11-26 on the iPhone with region Ukraine: [BUG-006](../../bugs/epic-2/2.4-my-items/BUG-006.md) #292; passed after the fix (PR #295) |
| [TC-2.4-03](../../test-cases/epic-2/2.4-my-items/TC-2.4-03.md) | Save on an empty form shows an error under each field and saves nothing | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-04](../../test-cases/epic-2/2.4-my-items/TC-2.4-04.md) | Item name takes up to 100 characters on one line, is trimmed, and doesn't have to be unique | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-05](../../test-cases/epic-2/2.4-my-items/TC-2.4-05.md) | Unit price adds the thousands separator, keeps 2 decimals, takes $0.00 to $999,999.99 | Passed | — | iPhone, Android | 11-26; rerun 11-29, 12-01 | Failed on 11-26 on the iPhone: [BUG-006](../../bugs/epic-2/2.4-my-items/BUG-006.md) #292; passed after the fix |
| [TC-2.4-06](../../test-cases/epic-2/2.4-my-items/TC-2.4-06.md) | Items are sorted A–Z ignoring case; names starting with a symbol or a digit come after Z | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-07](../../test-cases/epic-2/2.4-my-items/TC-2.4-07.md) | Search filters by part of the name as you type, ignoring case and word order | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-08](../../test-cases/epic-2/2.4-my-items/TC-2.4-08.md) | An item is edited from its row; the Edit form is pre-filled and shows the hint and Delete item | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-09](../../test-cases/epic-2/2.4-my-items/TC-2.4-09.md) | The ⋮ menu shows the item name, Edit and Delete item, and closes without changes | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-10](../../test-cases/epic-2/2.4-my-items/TC-2.4-10.md) | An item is deleted from the ⋮ menu or the Edit form after a confirmation | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-11](../../test-cases/epic-2/2.4-my-items/TC-2.4-11.md) | "Discard changes?" asks before changes are lost; Keep editing keeps them | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-12](../../test-cases/epic-2/2.4-my-items/TC-2.4-12.md) | Without a connection, Save keeps what was typed, and Try again saves it | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-13](../../test-cases/epic-2/2.4-my-items/TC-2.4-13.md) | Saving over a change made on the other phone asks to reload | Passed | — | iPhone, Android | 11-26 |  |
| [TC-2.4-14](../../test-cases/epic-2/2.4-my-items/TC-2.4-14.md) | A document keeps its Line item after the item is edited or deleted in My Items; a deleted item leaves the Item picker | Passed | — | iPhone | 12-14 | Waited for Epic 4. Job `AC10 test`, E-0008 |
| [TC-2.5-01](../../test-cases/epic-2/2.5-item-picker/TC-2.5-01.md) | Search in the picker: part of the name, any case, words in any order; no match shows "No items found." and Add new item stays | Passed | — | iPhone | 12-14 |  |
| [TC-2.5-02](../../test-cases/epic-2/2.5-item-picker/TC-2.5-02.md) | The picker rows look like My Items rows, sorted A–Z, with a square checkbox; nothing can be edited from the picker | Passed | — | iPhone | 12-14 |  |
| [TC-2.5-03](../../test-cases/epic-2/2.5-item-picker/TC-2.5-03.md) | A tap selects a row: light blue with a blue border and a ticked checkbox; Cancel and Save at the bottom; Add new item stays | Passed | — | iPhone | 12-14 |  |
| [TC-2.5-04](../../test-cases/epic-2/2.5-item-picker/TC-2.5-04.md) | Add new item: Save on an empty form shows an error under each field; "Discard changes?" asks before a typed name is lost | Passed | — | iPhone | 12-14 |  |
| [TC-2.5-05](../../test-cases/epic-2/2.5-item-picker/TC-2.5-05.md) | A new item saved with Save to My Items ticked: the picker comes back with it ticked, the toast shows, Save adds it to the Estimate and it is in My Items | Passed | — | iPhone | 12-14 | The picker comes back with the new item ticked; the Line item is added after Save in the picker |
| [TC-2.5-06](../../test-cases/epic-2/2.5-item-picker/TC-2.5-06.md) | An item added from the picker stays in My Items after its Line item is removed and after the Estimate is deleted | Passed | — | iPhone | 12-14 | E-0008 deleted in step 2 |
| [TC-2.5-07](../../test-cases/epic-2/2.5-item-picker/TC-2.5-07.md) | A new item saved with Save to My Items unticked goes only on the Estimate, with no toast | Passed | — | iPhone | 12-14 |  |
| [TC-2.5-08](../../test-cases/epic-2/2.5-item-picker/TC-2.5-08.md) | Cancel in the picker adds nothing and doesn't keep the selection | Passed | — | iPhone | 12-14 |  |
| [TC-2.5-09](../../test-cases/epic-2/2.5-item-picker/TC-2.5-09.md) | Without a connection, Save in the Add new item form keeps what was typed and Try again saves it | Passed | — | iPhone | 12-14 | Airplane mode |
| [TC-2.5-10](../../test-cases/epic-2/2.5-item-picker/TC-2.5-10.md) | With My Items empty the picker shows "No items yet. Add your first item." and Add new item | Passed | — | iPhone | 12-14 | A new account with no items |

## Bugs found

| Bug | GitHub | Story | Severity · Priority | Status | Case |
|---|---|---|---|---|---|
| [BUG-006](../../bugs/epic-2/2.4-my-items/BUG-006.md): Unit price on an iPhone with a comma region: the comma is ignored and the price grows 100 times | #292 | 2.4 | Major · High | Closed (fixed in PR #295, retested 2026-11-29) | TC-2.4-02, TC-2.4-05 |
| [BUG-015](../../bugs/epic-2/2.2-customer-list/BUG-015.md): search fields have no clear cross (Customers, Choose customer, My Items, Choose items); on Jobs the cross is a dark filled circle | #404 | 2.2 (also 2.3, 2.4, 2.5, 3.2, 3.7) | Minor · Low | Closed | found 2026-12-02, outside the cases; fixed in PR #405 (2026-12-02); retest on the iPhone passed 2026-12-15 |
| [BUG-023](../../bugs/epic-2/2.4-my-items/BUG-023.md): bottom sheets show a grab handle | #545 | 2.4 | Minor · Low | Closed | found 2026-12-10 in the Epic 4 run; fixed in PR #552; retest on the iPhone passed 2026-12-15 |

QA-1 also found [BUG-009](../../bugs/epic-2/2.1-customer-card/BUG-009.md) #347 ("+" on buttons, Story 2.1, Closed), outside this part.

## Deviations between the cases and the stories

- **Story 2.2: agreed design instead of the AC text.** The empty state ("No customers yet" + "Add your first customer.") and the no-match state ("No one called 'Xyz'." + **Add 'Xyz' as a new customer**) follow the design of task #121; **Refresh** shows only in the error state. Not a bug. Story 2.2 in `epics.md` now has the no-match text as built; its empty state is still one sentence "No customers yet. Add your first customer."
- **Story 2.4: error texts and the empty state from the app.** The AC asks for "an error in words" without the texts; the cases check the app's texts. The empty state is "No items yet" + "Add your first item.", as on Customers. Not a bug.
- **Story 2.5: the built picker differs from the first text of the story** (a round mark, one button **Add N items**, Add new item hidden while something is selected). The developers built it as Story 4.2 and UX-DR20 say; Story 2.5 in `epics.md`, EXPERIENCE.md and DESIGN.md were updated on 2026-12-14 (commit 53c8a90c), and the cases follow the updated text.
- **The picker from an Invoice** isn't tested: the Invoice form isn't finished. A code check shows the same form page and the same `ItemPicker` as for an Estimate; only the limit text differs. To check by hand when Invoices are ready.
- **Already covered in Epic 4:** ticking across a search, the order of the Line items, a grey item already added, the limit of 20 (TC-4.2-01…05, run on 2026-12-09 and 2026-12-10).

## Notes on the run

- **The list doesn't update by itself.** Items or Customers added on one phone show on the other only after a reload. The AC doesn't ask for live updates; not a bug.
- **Note for developers (not a bug):** on the iPhone a long press on an item row selects its text and shows Copy / Look Up / Translate.
- **Not tested:** AC14 of Story 2.4 (another Provider's item returns not-found) is an API check; TC-2.2-09 (skeleton); Android for TC-2.2-01, TC-2.4-14 and Story 2.5.
- **Staging database:** it pauses after 15 minutes without activity and has a monthly free limit, so the runs were done in one sitting where possible.

## Test data at the end

| Account | What is there |
|---|---|
| `qa+0136@[domain]` | The five test Customers of TC-2.2-01, one of them archived (TC-2.2-07) |
| `qa+mi1@[domain]` | My Items of Stories 2.4 and 4.2, plus `QA picker test` ($25.00, Service, Taxable) and `QA offline` ($5.00, Service, Taxable) from Story 2.5. `QA keep line` was deleted in TC-2.4-14. The Job `AC10 test` with the Estimate of TC-2.5-07 (`QA no save`); E-0008 was deleted in TC-2.5-06 |
| New account (TC-2.5-10) | No items |
