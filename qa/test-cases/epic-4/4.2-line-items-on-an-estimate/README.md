# Test cases: Story 4.2 Line items on an Estimate

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #245.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the picker opens, AC2 its parts, AC3 ticking, AC4 Save inactive, AC5 Save adds, AC6 Cancel and ✕, AC7 order and repeats, AC8 Add new item, AC9 the Save to My Items card, AC10 back to the picker, AC11 the toast, AC12 the row look, AC13 the stepper and ✕ place, AC14 + and −, AC15 ✕ removes, AC16 no editing in the row, AC17 My Items independence, AC18 20 items, AC19 "An estimate can have up to 20 items.", AC20 Add new item inactive.
- **Test account and data:** see [the run plan](../RUN-PLAN-4.1-4.7.md#test-data).
- **Not tested here:** screen-reader announcement of the toast (AC11).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-4.2-01](TC-4.2-01.md) | The Item picker: its parts, ticking and unticking, Save inactive with nothing ticked, ticks kept after a search, Cancel and ✕ add nothing | AC1, AC2, AC3, AC4, AC6 | High |
| [TC-4.2-02](TC-4.2-02.md) | Picked items become Line items in tap order, an item already added is grey in the picker; the row look; − / + and ✕ change the totals at once; Cancel brings nothing back as saved | AC5, AC7, AC12, AC13, AC14, AC15 | High |
| [TC-4.2-03](TC-4.2-03.md) | Add new item from the picker: the My Items form with Save to My Items ticked on its own card; ticked: the toast and the item in My Items; unticked: the item only on the Estimate; the same name with another price is allowed | AC8, AC9, AC10, AC11, AC16 | High |
| [TC-4.2-04](TC-4.2-04.md) | Line items and My Items don't change each other | AC17 | Medium |
| [TC-4.2-05](TC-4.2-05.md) | Up to 20 Line items: the picker stops at 20 with "An estimate can have up to 20 items.", Add new item turns inactive, and the form shows "An estimate can have up to 20 items." | AC18, AC19, AC20 | Medium |
