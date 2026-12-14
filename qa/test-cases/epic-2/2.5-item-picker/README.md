# Test cases: Story 2.5 Item picker

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the tasks that built the behaviour: #168–#170 the Item picker sheet, #171–#173 Add new item from the picker, #361 (4.2-T2) the reworked picker "Choose items": a square checkbox, **Add new item** always shown, **Cancel** and **Save**.
- AC numbers follow the order of the criteria in `epics.md` (updated on 2026-12-14 to the built behaviour, commit 53c8a90c): AC1 the picker opens, AC2 My Items is empty, AC3 search, AC4 tap a row, AC5 Save adds the Line items, AC6 the Add new item form, AC7 saved with Save to My Items ticked, AC8 unticked, AC9 Cancel, AC10 catalog item and Line item don't change each other, AC11 no editing in the picker.
- **Test account:** `qa+mi1@[domain]`; for TC-2.5-10 a new account with no items. Password `Plumber2026`.
- **Test data:** the Job `AC10 test` (made for [TC-2.4-14](../2.4-my-items/TC-2.4-14.md)) with E-0008 and later a new Estimate; the items `QA picker test` and `QA offline` stay in My Items.
- **Already covered in Epic 4, not repeated here:** ticking, ticks kept across a search, the order of the Line items, an item already added is grey, Save to My Items on its own card, the same name with another price, the limit of 20 items ([TC-4.2-01…05](../../epic-4/4.2-line-items-on-an-estimate/README.md)).
- **Not tested here:**
  - the picker opened from an Invoice: the Invoice form isn't finished. Covered by a code check: the Estimate and the Invoice use the same form page (`shared/documents/document-form-page`) with the same `ItemPicker`, and only the limit text differs ("An invoice can have up to 20 items."). To check by hand when Invoices are ready;
  - AC10 is [TC-2.4-14](../2.4-my-items/TC-2.4-14.md) and TC-4.2-04;
  - Android.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-2.5-01](TC-2.5-01.md) | Search in the picker: part of the name, any case, words in any order; no match shows "No items found." and Add new item stays | AC1, AC3 | High |
| [TC-2.5-02](TC-2.5-02.md) | The picker rows look like My Items rows, sorted A–Z, with a square checkbox; nothing can be edited from the picker | AC1, AC11 | Medium |
| [TC-2.5-03](TC-2.5-03.md) | A tap selects a row: light blue with a blue border and a ticked checkbox; Cancel and Save at the bottom; Add new item stays | AC1, AC4 | High |
| [TC-2.5-04](TC-2.5-04.md) | Add new item: Save on an empty form shows an error under each field; "Discard changes?" asks before a typed name is lost | AC6 | High |
| [TC-2.5-05](TC-2.5-05.md) | A new item saved with Save to My Items ticked: the picker comes back with it ticked, the toast shows, Save adds it to the Estimate and it is in My Items | AC5, AC6, AC7 | High |
| [TC-2.5-06](TC-2.5-06.md) | An item added from the picker stays in My Items after its Line item is removed and after the Estimate is deleted | AC7 | Medium |
| [TC-2.5-07](TC-2.5-07.md) | A new item saved with Save to My Items unticked goes only on the Estimate, with no toast | AC5, AC8 | High |
| [TC-2.5-08](TC-2.5-08.md) | Cancel in the picker adds nothing and doesn't keep the selection | AC9 | Medium |
| [TC-2.5-09](TC-2.5-09.md) | Without a connection, Save in the Add new item form keeps what was typed and Try again saves it | AC7 | High |
| [TC-2.5-10](TC-2.5-10.md) | With My Items empty the picker shows "No items yet. Add your first item." and Add new item | AC2 | Medium |

## Test run notes

- **Run on 2026-12-14 on the iPhone, all 10 passed.** Android not run, so by the template no case counts as Passed on both phones yet.
- **The built picker differs from the first text of Story 2.5** (a round mark, one bottom button **Add N items**, Add new item hidden while something is selected). The developers built it as Story 4.2 and UX-DR20 say; Story 2.5 in `epics.md`, EXPERIENCE.md and DESIGN.md were updated on 2026-12-14 to match. The cases follow the updated text.
- **After Save in the Add new item form** the picker comes back with the new item ticked; the Line item is added only after **Save** in the picker (Story 4.2). Not a bug.
