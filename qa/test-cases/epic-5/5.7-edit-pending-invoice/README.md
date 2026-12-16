# Test cases: Story 5.7 Edit a Pending Invoice, choose and add items

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #439. Tasks: 5.7/5.8-T1 #529 (server), 5.7/5.8-T2 #530 (screen and form).
- AC numbers follow the order of the criteria in `epics.md` (changed on 16 Dec 2026): AC1 **Edit** opens the form "Invoice I-NNNN"; AC2 the Item picker; AC3 only the quantity changes; AC4 up to 20 lines, nothing saved before **Save**; AC5 at 20 lines; AC6 **Add new item**; AC7 lines never change My Items; AC8 **Save** active as in Story 4.4: at least one Line item and a change; AC9 changed on another device; AC10 the Customer answers while the form is open; AC11 **Cancel** with changes; AC12 after Save: the Invoice screen, Pending, same number and link, the link shows the new version.
- **Not covered:** AC9 and AC10 need a second device or the Customer to answer at the same moment.
- **Test data, the Customer side, I-NNNN and dates:** see [Epic 5 test data](../README.md#test-data).
- **Job `Fix kitchen sink`** for `QA Customer A`: in the Job tap **Add invoice** (Story 5.2), add `AC repair` × 1 and `Copper pipe 1/2"` × 2, tap **Save**; then **Generate link** and copy the link. Used by every case; each case starts from the standard items, so put them back (or make the Job again) if a case changed them.
- **For TC-5.7-04 only:** My Items also has `QA Item 01` … `QA Item 20`, Material, Not taxable, $1.00.
- **"Discard changes?"** with **Keep editing** and **Discard** is the question of My Items and the Estimate form (Story 4.1).
- **The link page** after Save is checked here only for the new total; the "just updated" banner is in [5.9](../5.9-customer-opens-and-pays/README.md).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-5.7-01](TC-5.7-01.md) | Edit opens the Invoice form with the saved items, − / +, ×, Choose items, Delete, Cancel and Save | AC1 | High |
| [TC-5.7-02](TC-5.7-02.md) | The Item picker: search, Add new item, My Items A–Z, several at once; items on the Invoice are grey | AC2 | High |
| [TC-5.7-03](TC-5.7-03.md) | Only the quantity changes; Save keeps Pending, the number and the link, with the new total | AC3, AC12 | High |
| [TC-5.7-04](TC-5.7-04.md) | At 20 lines Choose items is inactive with "An invoice can have up to 20 items." | AC4, AC5 | Medium |
| [TC-5.7-05](TC-5.7-05.md) | Add new item from the picker saves to My Items when ticked, and only to this Invoice when unticked | AC6, AC7 | Medium |
| [TC-5.7-06](TC-5.7-06.md) | Changing or removing lines never changes My Items | AC7 | Medium |
| [TC-5.7-07](TC-5.7-07.md) | Save is active only with a change and at least one line | AC8 | Medium |
| [TC-5.7-08](TC-5.7-08.md) | Cancel closes at once with no changes and asks "Discard changes?" with changes | AC11, AC4 | Medium |

## Test run notes

- **Run on 2026-12-15** by QA-2 on staging, on both phones (iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome): all cases Passed. TC-5.7-07: **Save** is inactive until something changes, as AC8 says since 16 Dec 2026; the case was rewritten for it, re-run its new steps 2–3. No bugs. [Run report](../../../test-runs/epic-5-2026-12-15/README.md).
