# Bugs: Epic 2 — Customers and My Items

| ID | GitHub | Summary | Story | Severity | Priority | Status |
|---|---|---|---|---|---|---|
| [BUG-006](2.4-my-items/BUG-006.md) | #292 | Unit price: on an iPhone with a comma region, a comma is ignored and the price grows 100 times | 2.4 | Major | High | Closed |
| [BUG-009](2.1-customer-card/BUG-009.md) | #347 | Buttons still show a "+": Add phone, Add address and "Add '…' as a new customer" | 2.1 | Minor | Low | Closed |
| [BUG-015](2.2-customer-list/BUG-015.md) | #404 | Search fields: no clear cross on Customers, Choose customer and My Items; on Jobs the cross is a dark filled circle | 2.2 | Minor | Low | Closed |
| [BUG-023](2.4-my-items/BUG-023.md) | #545 | Bottom sheets show a grab handle (the short grey bar on top); the app doesn't use it | 2.4 | Minor | Low | Closed |
| [BUG-024](2.4-my-items/BUG-024.md) | #604 | Compact sheets have no line under the title: the item menu, the Job … menu and the Customer's Reject sheet | 2.4 | Minor | Low | Closed |
| [BUG-026](2.2-customer-list/BUG-026.md) | #632 | Search is not the same everywhere: field name, hint, counter and the no-match line differ between screens | 2.2 | Minor | Low | Closed |
| [BUG-036](2.4-my-items/BUG-036.md) | #694 | Titles don't follow one alignment rule: the item menu and the Job … menu are centred and not bold; Choose customer is on the left under "‹ New job" | 2.4 | Minor | Low | Closed |
| [BUG-043](2.1-customer-card/BUG-043.md) | #[ ] | The Customer address doesn't accept : and ; | 2.1 | Minor | Medium | Closed |
| [BUG-044](2.4-my-items/BUG-044.md) | #[ ] | The item name stops at 100 characters, and Notes show their own "too long" text | 2.4 | Minor | Low | Closed |
| [BUG-045](2.2-customer-list/BUG-045.md) | #[ ] | Empty Customers, My Items and Choose items show the search field, and the empty texts have no full stop | 2.2 | Minor | Low | Closed |
| [BUG-046](2.3-archive-customer/BUG-046.md) | #[ ] | The server deletes an archived Customer | 2.3 | Major | Medium | Closed |
| [BUG-047](2.4-my-items/BUG-047.md) | #[ ] | Type and Tax status on the item form have no * | 2.4 | — | — | Closed: not a bug |
| [BUG-048](2.2-customer-list/BUG-048.md) | #[ ] | Customers, My Items and Choose items aren't sorted letters first, then digits, then other characters | 2.2 | Minor | Low | Closed |
| [BUG-049](2.1-customer-card/BUG-049.md) | #[ ] | Three hints and notes on the Customer and item screens differ from the agreed texts | 2.1 | Minor | Low | Closed |
| [BUG-050](2.4-my-items/BUG-050.md) | #[ ] | A failed delete of an item or an expense says "Couldn't save…" | 2.4 | Minor | Low | Closed |
| [BUG-064](2.1-customer-card/BUG-064.md) | #736 | Lock lines look different on each screen; the Notes need "Notes" and the lock line "Only you see these notes." in the form and on the card | 2.1 | Minor | Low | Closed |
| [BUG-067](2.3-archive-customer/BUG-067.md) | #[ ] | After a refused delete of a Customer archived on another device, the Edit form stays and still offers Archive customer and Save | 2.3 | Minor | Low | New |

BUG-043 to BUG-050: found in the docs vs code check of 22 Dec 2026, not in a test run; not reproduced on staging yet. BUG-047 isn't a bug: the * is added by item-form.scss:45-46. BUG-050 also covers deleting an Expense (Epic 6).

BUG-043 to BUG-050 and BUG-064: retested on staging on 23 Dec 2026 (build of 23 Dec, about 15:50), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed. BUG-045 checked on a new empty account. BUG-048 and part of BUG-064 checked with names and a status set in the page, BUG-050 with the delete request failed in the page. A gap found while retesting BUG-046: after the refused delete the Edit form stays and Archive customer goes through again; filed as BUG-067.

BUG-026 and BUG-036: retested on staging on 22 Dec 2026 on iPhone 12 Pro (iOS 27.2.1, Safari), passed and closed (BUG-026 after PR #695, BUG-036 after PR #696); see the retest notes in their files.

See [how to add a bug](../README.md#how-to-add-a-bug).
