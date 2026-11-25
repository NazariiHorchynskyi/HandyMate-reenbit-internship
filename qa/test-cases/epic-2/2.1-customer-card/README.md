# Test cases: Story 2.1 create and edit a Customer card

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Story 2.1 is #108. Each case also links the task that built the behaviour: #116 the Customer model and endpoints, #117 the form, #118 the card view.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Customers tab, AC2 the fields and their rules, AC3 the errors, AC4 a phone of another Customer, AC5 tap-to-call and maps, AC6 no Document history, AC7 "Couldn't save" and "changed on another device", AC8 each Customer belongs to one Provider, AC9 no import from contacts.
- **Test account:** A `qa+1@[domain]`, password `Plumber2026`. Customer emails `qa+customer1@[domain]` to `qa+customer8@[domain]`. TC-2.1-07 to 10 use the Customer `José Test` from TC-2.1-01.
- **Texts from the app, not from the AC.** A wrong phone shows "Enter a valid US phone number."; AC3 says "Enter 10 digits.". The Company profile still shows "Enter 10 digits." for the same rule (see [BUG-001](../../../bugs/epic-1/1.5-onboarding/BUG-001.md)). The BA should align the texts.
- **Addresses don't open the maps app.** AC5 says each Address opens the phone's maps app (marked as an assumption); the card shows the address as plain text (design note of #118). The phone is a tap-to-call link (TC-2.1-01). To agree with the BA whether the maps link is needed.
- **Not tested here:** AC8 (one Provider can't see another's Customer: TC-1.3-17); the empty-email text, which isn't agreed yet (the wrong-email text is shown for now).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-2.1-01](TC-2.1-01.md) | A new Customer with all details is saved and shown on the card | AC1, AC2, AC6 | High |
| [TC-2.1-02](TC-2.1-02.md) | Name and Email are required and checked | AC2, AC3 | High |
| [TC-2.1-03](TC-2.1-03.md) | Up to 3 phones of 10 digits; a pasted +1 is removed | AC2, AC3 | High |
| [TC-2.1-04](TC-2.1-04.md) | Up to 3 addresses, each with a label; Other needs its own label | AC2 | High |
| [TC-2.1-05](TC-2.1-05.md) | The On-site contact follows the Name and Phone rules | AC2 | Medium |
| [TC-2.1-06](TC-2.1-06.md) | Notes take up to 1,000 characters, with a counter from 900 | AC2 | Medium |
| [TC-2.1-07](TC-2.1-07.md) | A phone that already belongs to another Customer shows a warning | AC4 | High |
| [TC-2.1-08](TC-2.1-08.md) | A Customer is edited from the card; unsaved changes ask before they're dropped | AC2, AC6 | High |
| [TC-2.1-09](TC-2.1-09.md) | Without a connection, Save keeps what was typed and can be tried again | AC7 · R4 | High |
| [TC-2.1-10](TC-2.1-10.md) | Saving over a change made on the other phone asks to reload | AC7 | Medium |
