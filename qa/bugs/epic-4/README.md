# Bugs: Epic 4 — Estimates

| ID | GitHub | Summary | Story | Severity | Priority | Status |
|---|---|---|---|---|---|---|
| [BUG-016](4.1-estimate-form-from-a-job/BUG-016.md) | #512 | New estimate form: the two empty grey rows have no "Item" and "$0.00 × 0" | 4.1 | Minor | Low | Closed |
| [BUG-017](4.6-estimate-screen-and-the-link/BUG-017.md) | #514 | Estimate screen and the Customer's page: the S (Service) badge is blue instead of amber | 4.6 | Minor | Low | Closed |
| [BUG-018](4.14-add-from-list/BUG-018.md) | #[ ] | New estimate from the list shows "‹ Estima…" instead of "‹ Estimates" | 4.14 | Minor | Low | New |
| [BUG-020](4.14-add-from-list/BUG-020.md) | #[ ] | Choose job isn't sorted by created date, newest first | 4.14 | Minor | Medium | New |
| [BUG-021](4.3-tax-and-totals-on-an-estimate/BUG-021.md) | #535 | Edit estimate: after a tax rate change, Save stays inactive, so the new rate can't be saved | 4.3 | Major | Medium | Closed |
| [BUG-022](4.2-line-items-on-an-estimate/BUG-022.md) | #536 | Choose items: over the 20-item limit the message says "You can add 1 more items." instead of "An estimate can have up to 20 items." | 4.2 | Minor | Low | Closed |
| [BUG-054](4.6-estimate-screen-and-the-link/BUG-054.md) | #[ ] | Estimates and Invoices don't show the current Job and Customer details while Pending, and don't keep them after the Customer's decision | 4.6 | Major | High | Closed |
| [BUG-055](4.1-estimate-form-from-a-job/BUG-055.md) | #[ ] | The new Estimate form doesn't say "Estimate" at the top | 4.1 | Minor | Low | Closed |
| [BUG-060](4.13-estimates-list/BUG-060.md) | #728 | Empty Estimates and Invoices tabs show "0 estimates" / "0 invoices" above "No … yet." | 4.13 | Minor | Low | Closed |
| [BUG-061](4.13-estimates-list/BUG-061.md) | #731 | Empty Estimates & Invoices tabs and empty Choose job have no icon, unlike every other empty list | 4.13 | Minor | Low | Closed |
| [BUG-063](4.2-line-items-on-an-estimate/BUG-063.md) | #735 | The Taxable / Not taxable label in Line items is lower than in My Items | 4.2 | Minor | Low | Closed |
| [BUG-065](4.1-estimate-form-from-a-job/BUG-065.md) | #737 | With no business name yet, Documents show an empty square and a divider; forms need a hint, screens and pages no header | 4.1 | Minor | Low | Closed |
| [BUG-066](4.2-line-items-on-an-estimate/BUG-066.md) | #738 | 10 toasts have no icon, and on two lines the toast icon is centred instead of on the first line | 4.2 | Minor | Low | Closed |

BUG-018 and BUG-020: found in the [Epic 4 run of 2026-12-10](../../test-runs/epic-4-2026-12-10/README.md); not filed on GitHub yet. Both were confirmed by hand on 2026-12-10. Three more findings of that run were dropped: the 1,000-character limit of the Reject comment and the Invoice staying Pending after Cancel job weren't reproduced by hand; a Job with an Invoice in Choose job waits for Story 5.6 (Invoices on the Jobs list).

BUG-054 and BUG-055: found in the docs vs code check of 22 Dec 2026, not in a test run, and reproduced on staging on 22 Dec 2026. BUG-054 also covers the Invoice (Epic 5).

BUG-060: found in the docs vs code check of 22 Dec 2026, not in a test run, and seen on staging on 22 Dec 2026: the BA decided on 22 Dec 2026 that an empty list has no count line. Also covers Story 5.5 (the Invoices tab).

BUG-061: found in the docs vs code check of 22 Dec 2026, not in a test run, and seen on staging on 22 Dec 2026: the BA decided on 22 Dec 2026 that these empty lists get an icon like all the others. Also covers Story 4.14 and Stories 5.5 and 5.6 (the Invoices tab and Choose job from Add invoice).

BUG-063: found in the docs vs code check of 22 Dec 2026, not in a test run, and seen on staging screenshots of 22 Dec 2026: the BA added the Tax status chip rule to DESIGN.md on 23 Dec 2026. Also covers Story 4.6 (the Estimate screen and the Customer page), the Invoice form and screen and the Customer's Invoice page (Epic 5).

BUG-066: found in the docs vs code check of 23 Dec 2026, not in a test run, in the code on main: the BA added the toast icons and the icon on the first line to DESIGN.md › Toast, EXPERIENCE.md and epics.md on 23 Dec 2026 (commit 17c8cdda). Also covers Stories 3.1 and 3.2 (Epic 3) and 5.2, 5.6, 5.7, 5.11 (Epic 5).

BUG-054, BUG-055, BUG-060, BUG-061, BUG-063 and BUG-065: retested on staging on 23 Dec 2026 (build of 23 Dec, about 15:50), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed. BUG-060, BUG-061 and BUG-065 checked on a new empty account; not checked for BUG-065: the Revise invoice form. BUG-066: fixed in PR #743, retested on staging on 23 Dec 2026 (build of 23 Dec, about 17:48), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed: the blue "i" on "This job already has an estimate.", the amber "!" on "Couldn't open. Check your signal and try again." (Add job) and "Couldn't load. Check your signal and try again." (Choose customer), and on two lines the icon on the first line. Not checked: the other blue-"i" texts and the Invoice ones.

See [how to add a bug](../README.md#how-to-add-a-bug).
