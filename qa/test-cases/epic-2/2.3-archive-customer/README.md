# Test cases: Story 2.3 delete or archive a Customer

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the task that built the behaviour: #122 the design, #123 the archive and restore endpoints, #124 Archive customer, the archived list and Restore, #137 the archived count in the Customers list.
- AC numbers follow the order of the criteria in `epics.md`: AC1 the Delete confirm, AC2 delete with no shared Documents, AC3 delete blocked with shared Documents, AC4 archive, AC5 the archived tab and Restore.
- **Test accounts:** A `qa+1@[domain]` with the Customers `Test Archive One` (phone `(512) 555-0161`) and `Test Archive Two` (email `qa+arch2@[domain]`); a new account `qa+cu1@[domain]` with one Customer for TC-2.3-06. Password `Plumber2026`.
- **Delete customer isn't built.** The client chose archive only on 2026-11-12 ("We do not need to delete", design note of #122). But the MVP Scope v1.1 of 2026-11-20 and `epics.md` still say a Customer with no linked and shared documents can be deleted (AC1–AC3). The BA should confirm which is right: until then AC1–AC3 aren't tested, and if delete is still needed, it's a missing feature.
- **Not tested yet:** that an archived Customer's Jobs, Documents, Payments and links keep working (AC4): needs Epics 3–5.

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-2.3-01](TC-2.3-01.md) | A Customer is archived after a confirmation and leaves the list and search | AC4 | High |
| [TC-2.3-02](TC-2.3-02.md) | Archiving with unsaved changes warns that they will be lost | AC4 | Medium |
| [TC-2.3-03](TC-2.3-03.md) | Archived customers have their own screen with search | AC5 | High |
| [TC-2.3-04](TC-2.3-04.md) | Restore from the archived list brings the Customer back to the list and search | AC5 | High |
| [TC-2.3-05](TC-2.3-05.md) | An archived card is read-only and can be restored from the card | AC4, AC5 | Medium |
| [TC-2.3-06](TC-2.3-06.md) | The empty lists say why they are empty | AC4, AC5 | Low |
| [TC-2.3-07](TC-2.3-07.md) | The duplicate phone warning also finds an archived Customer | AC4 | Medium |
| [TC-2.3-08](TC-2.3-08.md) | Without a connection, Restore shows a message and can be tried again | AC5 · R4 | Medium |
