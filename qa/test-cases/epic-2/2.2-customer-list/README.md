# Test cases: Story 2.2 Customer list and search

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 2.2 Customer list and search · tasks #120 (endpoint) and #121 (Customers tab, list and search).
- Test account: `qa+0136@[domain]`, the same account on both phones. The five test Customers are created in TC-2.2-01.
- No bugs found.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-2.2-01](TC-2.2-01.md) | An empty Customers list shows "No customers yet" and New customer | AC "no Customers" (EXPERIENCE.md P-09 empty) | Medium |
| [TC-2.2-02](TC-2.2-02.md) | The list is sorted A–Z by name, ignoring capital letters | AC "rows are sorted A–Z by name" (FR12) | High |
| [TC-2.2-03](TC-2.2-03.md) | Each row shows the name, the first phone or the Address (never the email) and a chevron | AC "each row … a meta line (first phone or first Address), and a chevron" (UX-DR10; FR12) | Medium |
| [TC-2.2-04](TC-2.2-04.md) | Search by part of a name filters the list as you type, from the first character | AC "search … matches part of a name … filters as I type"; "search starts from the first character" (FR12; MI19 2.4 §2.2) | High |
| [TC-2.2-05](TC-2.2-05.md) | Search by a second phone finds the Customer and shows that phone in the row | AC "if a second phone matches, the row shows that phone" (FR12; M12 slide 7) | Medium |
| [TC-2.2-06](TC-2.2-06.md) | A search with no match offers to add the text as a new Customer with Name filled in | AC "my search matches no one" (EXPERIENCE.md P-09 empty) | Medium |
| [TC-2.2-07](TC-2.2-07.md) | An archived Customer isn't in the list or its search | AC "archived Customers aren't in this list or its search" (FR15; MVP Scope v1.1 Delete or archive a customer) | High |
| [TC-2.2-08](TC-2.2-08.md) | When the list can't load, a plain message with Try again and Refresh shows, and Try again loads the list | AC "the list … fails" (UX-DR37, UX-DR46; M12 slide 7) | Medium |
| [TC-2.2-09](TC-2.2-09.md) | While the list loads, skeleton rows show | AC "the list is loading" (Story 1.7 skeleton rule; UX-DR37) | Low |

## Test run notes

- **Agreed design instead of the AC text.** The empty state and the no-match state follow the design agreed in task #121, not the AC wording (see [the design note](../../../../docs/design/epic2/story3/design-note-customers-tab-list-and-search.md), "Where the issue and … agreed design differ"):
  - empty: the title "No customers yet" (no full stop) and the text "Add your first customer.", where the AC has one sentence "No customers yet. Add your first customer.";
  - no match: the title "No one called 'Xyz'." and the button **+ Add 'Xyz' as a new customer**, where the AC has one sentence "No one called 'Lin'. Add 'Lin' as a new customer?";
  - **Refresh** shows only in the error state, not on a loaded list.
  
  Not a bug. The AC of Story 2.2 in epics.md should be updated to match the design.
- **TC-2.2-01:** Passed on iPhone. Android not run: the account already had Customers.
- **TC-2.2-07:** Passed on iPhone. On Android only step 1 was checked (Zoe isn't in the list, **Archived (1)**).
- **TC-2.2-09:** Not run: on a normal phone connection the skeleton can't be seen.
- During the iPhone run the banner "A new version is ready. Reload" appeared (web update after PR #198). Reload was tapped before TC-2.2-07; the results before and after are the same.
