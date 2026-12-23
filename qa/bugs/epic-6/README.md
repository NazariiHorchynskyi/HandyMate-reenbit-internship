# Bugs: Epic 6 — Expenses, Job Profit and notifications

| ID | GitHub | Summary | Story | Severity | Priority | Status |
|---|---|---|---|---|---|---|
| [BUG-032](6.4-job-profit/BUG-032.md) | #673 | The Total and Profit blocks don't match the accepted look: Total amount 24 px, "Approved on", bold date, the profit note inside the card | 6.4 | Minor | Medium | Closed |
| [BUG-035](6.7-notifications/BUG-035.md) | #[ ] | The notification card shows the Customer's comment in curly quotes | 6.7 | Trivial | Low | Closed |
| [BUG-057](6.7-notifications/BUG-057.md) | #[ ] | Notifications are marked read before the list is shown | 6.7 | Major | Medium | Closed |

BUG-035: seen in the [Epic 6 run of 2026-12-17](../../test-runs/epic-6-2026-12-17/README.md); not filed on GitHub yet. QA checked the card on staging on 18 Dec 2026: the comment is in straight quotes. The email (BUG-031, #663) was fixed on 18 Dec 2026 too; see "Bugs filed on GitHub only" in [the bugs list](../README.md).

BUG-057: found in the docs vs code check of 22 Dec 2026, not in a test run, and reproduced on staging on 22 Dec 2026. Deleting an Expense is part of BUG-050 (Epic 2).

BUG-057: retested on staging on 23 Dec 2026 (build of 23 Dec, about 15:50), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed; the lost connection was imitated by holding back the answer of the list request in the page.

See [how to add a bug](../README.md#how-to-add-a-bug).

BUG-032: retested on staging on 21 Dec 2026 ([run](../../test-runs/epic-6-new-cases-2026-12-21/README.md)): "Only you see the profit." with a lock icon is a caption 8 px under the Profit card, with no divider under the last row; the Total amount is 22 px bold; under Total "Approved" and the date are regular and green; on the Invoice the date after "Paid" is regular.
