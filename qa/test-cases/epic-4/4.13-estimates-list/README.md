# Test cases: Story 4.13 Estimates list in Estimates & Invoices

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story: 4.13 Estimates list in Estimates & Invoices (`epics.md`, Epic 4). Tasks: add the numbers when the story is built.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the screen and its tabs; AC2 all Estimates, grouped by created date; AC3 the group headings; AC4 the Estimate card; AC5 a tap on a card; AC6 the search field and the count line; AC7 search; AC8 the count of found Estimates; AC9 nothing found; AC10 no Estimates; AC11 **Add estimate** pinned at the bottom.
- **Test data:** see [Epic 4 test data](../README.md#test-data). Provider A has the Estimates of Stories 4.8–4.12 (all for `QA Customer A`), made **a day or more before** this run, so the list has more than the "Today" group. On the day of the run add, each with `AC repair` × 1 (Total $162.38), saved as Pending with no link:
  - `Seal driveway cracks` for `QA Lakeside Rentals` (no phone, no address);
  - `Replace the kitchen sink drain and both shutoff valves under the sink, then test for leaks` for `QA Customer A` (a long title, to check wrapping).
- **N in the count line** is the number of Estimates in the account; count them before TC-4.13-05.
- **Texts not in the AC.** TC-4.13-07: the message when another Provider's Estimate is opened isn't in the stories; the case expects a not-found message and none of Provider A's data (as for Jobs, TC-3.4-07).
- **Checked in other stories:** **Add estimate** itself in [4.14](../4.14-add-from-list/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.13-01](TC-4.13-01.md) | With no Estimates, Estimates & Invoices opens on the Estimates tab with "No estimates yet." and Add estimate | AC1, AC10, AC11 | High |
| [TC-4.13-02](TC-4.13-02.md) | The tab lists Estimates of every status, each as a card, grouped by created date, newest first | AC2, AC3, AC11 | High |
| [TC-4.13-03](TC-4.13-03.md) | An Estimate card shows the Job title, total, Customer, address, number and date, status and › | AC4 | High |
| [TC-4.13-04](TC-4.13-04.md) | A tap on a card opens the Estimate screen with "‹ Estimates" and the same actions as from the Job | AC5 | High |
| [TC-4.13-05](TC-4.13-05.md) | Search finds Estimates by Customer name or Job title, in any order and case, and shows how many were found | AC6, AC7, AC8 | High |
| [TC-4.13-06](TC-4.13-06.md) | A search with no results shows "0 estimates found" and "No estimates found for 'gazebo'."; the number isn't searched | AC7, AC9 | Medium |
| [TC-4.13-07](TC-4.13-07.md) | Another Provider doesn't see Provider A's Estimates in the list or by their address | AC2; test plan R2 | High |

## Test run notes

- **Run on 2026-12-10** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): TC-4.13-02…07 Passed; TC-4.13-01 Failed: the header shows "‹" without "More" ([BUG-019](../../../bugs/epic-1/1.6-app-menu/BUG-019.md), filed under Story 1.6 because every screen opened from More has it); the rest of TC-4.13-01 as expected. Only "Today" and "Yesterday" headings could be seen. [Run report](../../../test-runs/epic-4-2026-12-10/README.md).
