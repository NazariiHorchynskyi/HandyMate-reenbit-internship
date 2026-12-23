# Bugs: Epic 3 — Jobs

| ID | GitHub | Summary | Story | Severity | Priority | Status |
|---|---|---|---|---|---|---|
| [BUG-010](3.7-jobs-list/BUG-010.md) | #[ ] | Jobs: the empty Active and Canceled tabs don't say "yet" | 3.7 | Minor | Low | New |
| [BUG-008](3.1-add-job-new-job-form/BUG-008.md) | #346 | New Job form: the Address doesn't follow the chosen Customer | 3.1 | Major | High | Closed |
| [BUG-011](3.1-add-job-new-job-form/BUG-011.md) | #385 | Bottom bar: Add job is not in the middle of the bar | 3.1 | Minor | High | Closed |
| [BUG-012](3.7-jobs-list/BUG-012.md) | #386 | Jobs search with no match shows a large search icon, curly quotes and "Check the spelling." | 3.7 | Minor | Low | Closed |
| [BUG-013](3.2-choose-or-add-customer/BUG-013.md) | #394 | Duplicate phone warning: the two actions are shifted to the right instead of on the left | 3.2 | Minor | Low | Closed |
| [BUG-014](3.3-visits-on-a-job/BUG-014.md) | #396 | Visit form on iPhone: Date and times show the phone's region format, and past days can be chosen in the calendar | 3.3 | Major | Medium | Closed |
| [BUG-028](3.4-job-screen/BUG-028.md) | #644 | "This job no longer exists." shows a second back, "Back to jobs" | 3.4 | Minor | Low | New |
| [BUG-033](3.4-job-screen/BUG-033.md) | #678 | Empty parts of the Job screen show grey text with no card, not in a white card like the other parts | 3.4 | Minor | Medium | Closed |
| [BUG-034](3.7-jobs-list/BUG-034.md) | #680 | Jobs tab, Active: the band of Jobs with all Visits over says "Not paid" and runs edge to edge | 3.7 | Minor | Medium | Closed |
| [BUG-051](3.3-visits-on-a-job/BUG-051.md) | #[ ] | A future Visit on a Completed or Canceled Job has no line that says why it can't be changed | 3.3 | Minor | Low | Closed |
| [BUG-052](3.6-edit-delete-job/BUG-052.md) | #[ ] | The Edit sheet of a Job is titled "Edit job" instead of "Edit" | 3.6 | Minor | Low | Closed |
| [BUG-053](3.6-edit-delete-job/BUG-053.md) | #[ ] | The Delete job dialog says "draft documents" instead of "pending documents" | 3.6 | Minor | Low | Closed |
| [BUG-059](3.7-jobs-list/BUG-059.md) | #727 | The empty Canceled tab on Jobs has no line under the title | 3.7 | Minor | Low | Closed |
| [BUG-062](3.2-choose-or-add-customer/BUG-062.md) | #733 | On Choose customer "‹ New job" and the title sit lower than on every other screen with "‹ …" | 3.2 | Minor | Low | Closed |

BUG-033: retested on staging on 21 Dec 2026 ([run](../../test-runs/epic-6-new-cases-2026-12-21/README.md)): "No estimate yet.", "No estimate.", "No invoice yet.", "No expenses yet." and both Profit lines are grey text in a white card; the Add links are under the card.

BUG-034: Closed on the GitHub board (21 Dec 2026).

BUG-051 to BUG-053: found in the docs vs code check of 22 Dec 2026, not in a test run. BUG-051 was reproduced on staging on 22 Dec 2026; BUG-052 and BUG-053 aren't yet.

BUG-059: found in the docs vs code check of 22 Dec 2026, not in a test run, and seen on staging on 22 Dec 2026: the line was added by a BA decision on 22 Dec 2026.

BUG-062: noticed by a developer while fixing BUG-036 and confirmed by the BA on staging on 22 Dec 2026; the rule "one header spacing for every screen with a back above the title" was added to DESIGN.md the same day.

BUG-051, BUG-052, BUG-053, BUG-059 and BUG-062: retested on staging on 23 Dec 2026 (build of 23 Dec, about 15:50), Chrome device mode 394 × 852, and by the BA on iPhone 15 (Safari) and Nothing Phone (4a) (Chrome), and closed. BUG-059 checked on a new empty account; BUG-062 measured at 279 px wide.

See [how to add a bug](../README.md#how-to-add-a-bug).
