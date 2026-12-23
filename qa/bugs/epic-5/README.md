# Bugs: Epic 5 — Invoices

| ID | GitHub | Summary | Story | Severity | Priority | Status |
|---|---|---|---|---|---|---|
| [BUG-027](5.10-customer-rejects/BUG-027.md) | #[ ] | The Reject sheet opens with the comment already sent when the Customer rejects again | 5.10 | Minor | Low | New |
| [BUG-056](5.9-customer-opens-and-pays/BUG-056.md) | #[ ] | Reject stays active under the "This invoice was just updated" banner | 5.9 | Minor | Low | Closed |
| [BUG-058](5.9-customer-opens-and-pays/BUG-058.md) | #725 | The Customer's paid Invoice says "Paid MM/DD/YYYY." instead of "You paid this invoice on MM/DD/YYYY." and doesn't say "in cash" | 5.9 | Minor | Medium | Closed |

BUG-027: seen in the [Epic 5 run of 2026-12-16](../../test-runs/epic-5-2026-12-16/README.md); not filed on GitHub yet.

BUG-056: found in the docs vs code check of 22 Dec 2026, not in a test run, and reproduced on staging on 22 Dec 2026. The Job and Customer details on an Invoice are part of BUG-054 (Epic 4).

BUG-058: found in the docs vs code check of 22 Dec 2026, not in a test run: the text was changed by a BA decision on 22 Dec 2026. Also covers Stories 8.2 and 8.9.

BUG-056 and BUG-058: retested on staging on 23 Dec 2026 (build of 23 Dec, about 15:50), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed.

See [how to add a bug](../README.md#how-to-add-a-bug).
