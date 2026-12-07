# Test cases: Story 3.2 Choose or add a Customer for a Job

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story issue #206.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Choose customer screen, AC2 the list (order, rows, own Customers only, loading and error), AC3 tapping a Customer, AC4 "‹ New job", AC5 the search, AC6 no Customers, AC7 all archived, AC8 no match and "Add '…' as a new customer", AC9 New customer always visible, AC10 the Customer form from New customer, AC11 saving it, AC12 a phone of another Customer, AC13 closing New job after adding a Customer, AC14 closing the Customer form.
- **Test accounts:** `qa+mi1@[domain]` and, for TC-3.2-11 and TC-3.2-12, `qa+0107@[domain]` (no Customers before the run). Password `Plumber2026`.
- **Test data:** the Customers of `qa+mi1@[domain]` from Story 3.1, named here by role: **Customer A** with a phone `(555) 562-3847` and an Address; **Customer B** with no Address; **Customer C** with a phone `(555) 824-7158` and an Address; **Customer D** with no phone; `Test Discard Customer` (archived in TC-3.2-02).
- **Run status (2026-12-02):** all 13 cases passed on the iPhone (iPhone 12 Pro, iOS 27.2.1, Safari); found [BUG-013](../../../bugs/epic-3/3.2-choose-or-add-customer/BUG-013.md) (#394) in TC-3.2-08; Android not run yet.
- **Not tested here:** "only my own Customers" (AC2): checked in [TC-3.1-12](../3.1-add-job-new-job-form/TC-3.1-12.md); the loading skeleton (AC2): too fast to see on staging; the warning sentence for a duplicate phone (AC12): not agreed yet.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-3.2-01](TC-3.2-01.md) | Choose customer opens as a full screen with "‹ New job", the title, a search field and New customer at the bottom | AC1, AC9 | High |
| [TC-3.2-02](TC-3.2-02.md) | The list shows only active Customers A–Z, each with the name, email, first phone and › | AC2 | High |
| [TC-3.2-03](TC-3.2-03.md) | Tapping a Customer chooses it; "‹ New job" goes back with nothing changed | AC3, AC4 | High |
| [TC-3.2-04](TC-3.2-04.md) | Search finds by part of a name or a phone, from the first character, not by email; clearing shows the full list | AC5 | High |
| [TC-3.2-05](TC-3.2-05.md) | A search with no match offers "Add 'Zed' as a new customer", which opens the form with the Name filled in | AC8 | High |
| [TC-3.2-06](TC-3.2-06.md) | New customer opens the full Customer form, empty even when the search has text | AC10 | High |
| [TC-3.2-07](TC-3.2-07.md) | A new Customer is saved to Customers and chosen on the New job form, with no "Saved." message | AC11 | High |
| [TC-3.2-08](TC-3.2-08.md) | A phone that belongs to another Customer shows a warning with "Choose …" and "Save anyway" | AC12 | High |
| [TC-3.2-09](TC-3.2-09.md) | A Customer added from Choose customer stays when the New job form is closed without Save | AC13 | Medium |
| [TC-3.2-10](TC-3.2-10.md) | Closing the Customer form without saving goes back to Choose customer and creates nothing | AC14 | Medium |
| [TC-3.2-11](TC-3.2-11.md) | With no Customers, Choose customer has no search and says "No customers yet." | AC6 | Medium |
| [TC-3.2-12](TC-3.2-12.md) | With all Customers archived, Choose customer has no search and says "All your customers are archived." | AC7 | Medium |
| [TC-3.2-13](TC-3.2-13.md) | Choose customer without a signal shows "Couldn't load." with Try again | AC2 | Medium |
